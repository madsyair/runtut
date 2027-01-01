// The task pane: a browser control that shows the page in the web folder.  The page is read from the disk; there is no
// server, and every request to another address is refused.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Runtut
{
    [ComVisible(true), Guid("A9C1D3B7-5E0F-4B7E-8B1C-2D6E4F90C3A5"), ProgId("Runtut.Pane"), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Pane : UserControl
    {
        const string Address = "runtut.example";        // a name that never exists on the internet (RFC 2606)
        const string RuntimePage = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
        static readonly string Profile = Path.Combine(Log.Data, "webview");
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 1 << 22 };
        readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 15 };
        Jembatan bridge;
        Setelan settings;
        WebView2 view;
        int owner;
        static string reports;
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
        readonly System.Windows.Forms.Timer life = new System.Windows.Forms.Timer { Interval = 5000 };
        /// <summary>Its window was closed.</summary>
        internal Action Gone = () => { };

        public Pane()
        {
            BackColor = SystemColors.Window;
            Dock = DockStyle.Fill;
            timer.Tick += (s, e) => { if (bridge != null) bridge.Tick(); if (bridge == null || !bridge.Busy) timer.Stop(); };
            // Word hides the pane of a closed window but keeps it, with its browser and the text of the document.
            life.Tick += (s, e) => { if (owner != 0 && !IsWindow(new IntPtr(owner))) { life.Stop(); Gone(); Dispose(); } };
        }

        [ComVisible(false)]
        public void Start(object word, object window, int owner, Setelan settings)
        {
            this.owner = owner;
            life.Start();
            this.settings = settings;
            bridge = new Jembatan(word, window, settings, Post) { Log = Log.Write };
        }

        /// <summary>A button of the ribbon was pressed.</summary>
        [ComVisible(false)]
        public void Run(string command)
        {
            bridge.Command(command);
            if (view == null) Open(); else view.Focus();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                timer.Dispose();
                life.Dispose();
                if (bridge != null) bridge.Dispose();
                bridge = null;
            }
            base.Dispose(disposing);
        }

        async void Open()
        {
            try
            {
                // Without this the rest would go on in another thread than Word's.
                if (!(SynchronizationContext.Current is WindowsFormsSynchronizationContext))
                    SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
                Empty();
                view = new WebView2 { Dock = DockStyle.Fill };
                Controls.Add(view);
                FindLoader();
                // Reports about crashes of the browser stay on this computer, and CleanUp deletes them.
                var environment = await CoreWebView2Environment.CreateAsync(null, Profile, new CoreWebView2EnvironmentOptions { IsCustomCrashReportingEnabled = true });
                try { reports = environment.FailureReportFolderPath; } catch (Exception) { }        // older runtimes do not tell
                var options = environment.CreateCoreWebView2ControllerOptions();
                options.IsInPrivateModeEnabled = true;
                await view.EnsureCoreWebView2Async(environment, options);
                var core = view.CoreWebView2;
                var s = core.Settings;
                s.AreBrowserAcceleratorKeysEnabled = false; // F5 or Ctrl+P would act on the pane
                s.IsStatusBarEnabled = false;
                s.AreDevToolsEnabled = false;
                s.AreDefaultContextMenusEnabled = false;
                s.AreHostObjectsAllowed = false;
                s.IsGeneralAutofillEnabled = false;
                s.IsPasswordAutosaveEnabled = false;
                s.IsReputationCheckingRequired = false;
                s.IsBuiltInErrorPageEnabled = false;
                core.SetVirtualHostNameToFolderMapping(Address, Path.Combine(Log.Home, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested += (o, e) =>
                {
                    string u = e.Request.Uri;
                    if (!Ours(u) && !u.StartsWith("data:", StringComparison.Ordinal) && !u.StartsWith("blob:https://" + Address + "/", StringComparison.Ordinal)) e.Response = environment.CreateWebResourceResponse(null, 403, "Refused", "");
                };
                core.NavigationStarting += (o, e) => { if (!Ours(e.Uri)) e.Cancel = true; else if (bridge != null) bridge.Lost(); };
                core.FrameNavigationStarting += (o, e) => e.Cancel = true; // the page has no frames
                core.NewWindowRequested += (o, e) => e.Handled = true;
                core.DownloadStarting += (o, e) => { e.Cancel = true; e.Handled = true; };
                core.PermissionRequested += (o, e) => { e.State = CoreWebView2PermissionState.Deny; e.Handled = true; };
                core.WebMessageReceived += (o, e) =>
                {
                    if (!Ours(e.Source)) return;
                    string text = e.WebMessageAsJson;
                    BeginInvoke(new Action(() => { if (bridge == null) return; bridge.Receive(text); if (bridge.Busy) timer.Start(); })); // Word may show a window; not inside the browser's event
                };
                core.ProcessFailed += (o, e) =>
                {
                    Log.Write("browser: " + e.ProcessFailedKind);
                    var later = new System.Windows.Forms.Timer { Interval = 10000 };        // the file is written after this event
                    later.Tick += (x, y) => { later.Dispose(); CleanUp(); };
                    later.Start();
                    if (e.ProcessFailedKind != CoreWebView2ProcessFailedKind.BrowserProcessExited && e.ProcessFailedKind != CoreWebView2ProcessFailedKind.RenderProcessExited) return;
                    if (bridge != null) bridge.Lost();
                    view = null;
                    BeginInvoke(new Action(() => Apologise(Texts.Get(settings.Language, "gagal", 0), null)));
                };
                view.GotFocus += (o, e) => { if (bridge == null) return; bridge.Look(); if (bridge.Busy) timer.Start(); };
                core.Navigate("https://" + Address + "/panel.html");
                view.Focus();
            }
            catch (WebView2RuntimeNotFoundException) { Apologise(Texts.Get(settings.Language, "runtime", 0), Texts.Get(settings.Language, "runtime", 1)); }
            catch (Exception e)
            {
                Log.Write("pane: " + e.GetType().Name + " 0x" + Marshal.GetHRForException(e).ToString("X8"));
                Apologise(Texts.Get(settings.Language, "gagal", 0), null);
            }
        }

        /// <summary>Tells WebView2 where its loader is, by its full path.  Word has a pane per window, all in one process, and
        /// WebView2 refuses to be told again once the first pane has loaded it.</summary>
        static void FindLoader()
        {
            string cpu = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
            try { CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Log.Home, "runtimes", "win-" + cpu, "native")); }
            catch (InvalidOperationException) { }
        }

        /// <summary>A crash file of the browser can hold parts of its memory, so also of the document.</summary>
        internal static void CleanUp()
        {
            foreach (string folder in new[] { Path.Combine(Profile, "EBWebView", "Crashpad", "reports"), reports })
            {
                if (string.IsNullOrEmpty(folder) || !folder.StartsWith(Log.Data, StringComparison.OrdinalIgnoreCase) || !Directory.Exists(folder)) continue;
                foreach (string f in Directory.GetFiles(folder, "*", SearchOption.AllDirectories))
                    try { File.Delete(f); }
                    catch (IOException) { }
                    catch (UnauthorizedAccessException) { }
            }
        }

        static bool Ours(string address) { return address.StartsWith("https://" + Address + "/", StringComparison.Ordinal); }

        /// <summary>A control that is only taken out would keep its browser.</summary>
        void Empty()
        {
            var old = new Control[Controls.Count];
            Controls.CopyTo(old, 0);
            Controls.Clear();
            foreach (var c in old) Log.Try("browser", c.Dispose);
        }

        void Apologise(string text, string link)
        {
            view = null;
            Empty();
            var label = new LinkLabel { Dock = DockStyle.Fill, Padding = new Padding(16), Font = new Font("Segoe UI", 10), LinkArea = new LinkArea(0, 0) };
            label.Text = link == null ? text : text + "\n\n" + link;
            if (link != null)
            {
                label.Links.Add(text.Length + 2, link.Length);
                label.LinkClicked += (s, e) => Process.Start(RuntimePage);
            }
            Controls.Add(label);
        }

        /// <summary>The browser can end at any moment; its event comes later than the error here.</summary>
        void Post(object message)
        {
            try { if (view != null && view.CoreWebView2 != null) view.CoreWebView2.PostWebMessageAsJson(json.Serialize(message)); }
            catch (Exception e) when (e is InvalidOperationException || e is COMException) { Log.Write("message: " + e.GetType().Name); }
        }
    }
}
