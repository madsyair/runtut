// Runtut inside Word: a COM add-in with its own tab on the ribbon and a task pane.  The frame is that of Berumus.
using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Runtut
{
    [ComVisible(true), Guid("6B0B7C52-3C0E-4E59-9C6E-0F1D7D5A2E91"), ProgId("Runtut.AddIn"), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class AddIn : IDTExtensibility2, IRibbonExtensibility, ICustomTaskPaneConsumer
    {
        dynamic word, factory, ribbon;
        Setelan settings;
        /// <summary>Word has a window per document, and a task pane belongs to one window.</summary>
        readonly Dictionary<int, dynamic> panes = new Dictionary<int, dynamic>();

        static AddIn()
        {
            // The WebView2 libraries stand beside this file, not beside WINWORD.EXE.
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                var name = new AssemblyName(e.Name).Name;
                if (!name.StartsWith("Microsoft.Web.WebView2", StringComparison.Ordinal) && name != "Runtut.AddIn") return null;
                string file = Path.Combine(Log.Home, name + ".dll");
                return File.Exists(file) ? Assembly.LoadFrom(file) : null;
            };
        }

        // ------------------------------------------------------------ start and end

        public void OnConnection(object application, int mode, object addIn, ref Array custom)
        {
            word = application;
            Log.Try("note", () =>
            {
                // For Runtut.exe, which looks whether Word has started the add-in.
                using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Runtut")) k.SetValue("RunsIn", System.Diagnostics.Process.GetCurrentProcess().Id, RegistryValueKind.DWord);
            });
            Log.Try("connect", () => Log.Write("started in Word " + word.Version + " " + RuntimeInformation.ProcessArchitecture));
            Log.Try("crash files", Pane.CleanUp);
        }

        /// <summary>Read at the first use: at the start Word must not wait for a file.</summary>
        Setelan Settings
        {
            get
            {
                if (settings != null) return settings;
                string language = "en";
                Log.Try("language", () => { if ((int)word.LanguageSettings.LanguageID(2) == 1057) language = "id"; });      // that of Word's own menus
                settings = new Setelan(Path.Combine(Log.Data, "setelan.json"), language);
                settings.Changed += (w, added) => { if (w == null && ribbon != null) ribbon.Invalidate(); };
                return settings;
            }
        }

        public void OnDisconnection(int mode, ref Array custom)
        {
            foreach (dynamic p in new List<dynamic>(panes.Values)) Log.Try("close", () => ((Pane)p.ContentControl).Dispose());
            panes.Clear();
            ribbon = factory = word = null;
            Log.Try("crash files", Pane.CleanUp);
            GC.Collect();
            GC.WaitForPendingFinalizers();
        }

        public void OnAddInsUpdate(ref Array custom) { }
        public void OnStartupComplete(ref Array custom) { }
        public void OnBeginShutdown(ref Array custom) { }
        public void CTPFactoryAvailable(object factory) { this.factory = factory; }

        // ------------------------------------------------------------ ribbon

        public string GetCustomUI(string id) { return Ribbon(); }

        internal static string Ribbon()
        {
            using (var s = typeof(AddIn).Assembly.GetManifestResourceStream("Ribbon.xml"))
            using (var r = new StreamReader(s)) return r.ReadToEnd();
        }

        public void OnRibbon(object ui) { ribbon = ui; }
        public string GetLabel(object control) { return Texts.Get(Settings.Language, (string)((dynamic)control).Id, 0); }
        public string GetTip(object control) { return Texts.Get(Settings.Language, (string)((dynamic)control).Id, 1); }

        public void OnButton(object control)
        {
            string say = null;
            try { ShowPane().Run((string)((dynamic)control).Id); }
            catch (Tolak e) { say = Texts.Get(Settings.Language, e.Message, 0); }
            catch (Exception e)
            {
                Log.Write("button: " + e.GetType().Name + " 0x" + Marshal.GetHRForException(e).ToString("X8"));
                say = Texts.Get(Settings.Language, "gagal", 0);
            }
            if (say != null) MessageBox.Show(say, "Runtut", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        // ------------------------------------------------------------ task pane

        Pane ShowPane()
        {
            if ((int)word.Documents.Count == 0) throw new Tolak((int)word.ProtectedViewWindows.Count > 0 ? "terproteksi" : "tanpa-dokumen");
            dynamic window = word.ActiveWindow;
            int key = window.Hwnd;
            dynamic pane;
            if (panes.TryGetValue(key, out pane))
            {
                try { pane.Visible = true; return (Pane)pane.ContentControl; }
                catch (COMException) { panes.Remove(key); } // its window was closed and the number used again
                catch (InvalidComObjectException) { panes.Remove(key); }
            }
            pane = factory.CreateCTP("Runtut.Pane", "Runtut", window);
            var control = (Pane)pane.ContentControl;
            control.Gone = () => panes.Remove(key);
            control.Start(word, window, key, Settings);
            pane.Width = 380;
            pane.Visible = true;
            panes[key] = pane;
            return control;
        }
    }

    /// <summary>A short file for finding out why something does not work.  Kinds and numbers of errors only: the message of an
    /// error could hold words of the document.</summary>
    static class Log
    {
        public static readonly string Home = Path.GetDirectoryName(typeof(Log).Assembly.Location);
        public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Runtut");

        public static void Write(string text)
        {
            try
            {
                Directory.CreateDirectory(Data);
                string file = Path.Combine(Data, "log.txt");
                if (File.Exists(file) && new FileInfo(file).Length > 200000) File.Delete(file);
                File.AppendAllText(file, DateTime.Now.ToString("s") + " " + text + Environment.NewLine);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        public static void Try(string what, Action job)
        {
            try { job(); }
            catch (Exception e) { Write(what + ": " + e.GetType().Name + " 0x" + Marshal.GetHRForException(e).ToString("X8")); }
        }
    }

    static class Texts
    {
        /// <summary>part: 0 the label, 1 the explanation.</summary>
        public static string Get(string language, string id, int part)
        {
            string[] t;
            return All.TryGetValue(id, out t) ? t[(language == "id" ? 2 : 0) + part] : id;
        }

        static readonly Dictionary<string, string[]> All = new Dictionary<string, string[]>
        {
            { "RuntutGroup", new[] { "Academic English", "", "Bahasa Inggris akademik", "" } },
            { "periksa", new[] { "Check", "Check the English of this document. Nothing is sent anywhere.", "Periksa", "Memeriksa bahasa Inggris naskah ini. Naskah tidak dikirim ke mana pun." } },
            { "fokus", new[] { "Suggestions", "Show the list of suggestions.", "Saran", "Menampilkan daftar saran." } },
            { "gagal", new[] { "Runtut could not open its pane. Close Word, open it again and try once more.", "", "Runtut tidak dapat membuka panelnya. Tutup Word, buka lagi, lalu coba sekali lagi.", "" } },
            { "tanpa-dokumen", new[] { "Open a document first.", "", "Buka dokumen dahulu.", "" } },
            { "terproteksi", new[] { "Choose \"Enable Editing\" in Word first. Runtut does not read a document in Protected View.", "", "Klik \"Enable Editing\" di Word dahulu. Runtut tidak membaca naskah di Tampilan Terproteksi.", "" } },
            { "runtime", new[] { "The pane needs the free Microsoft Edge WebView2 Runtime. Install it, then choose the button again.", "Download from Microsoft",
                "Panel ini membutuhkan Microsoft Edge WebView2 Runtime yang gratis. Pasang dahulu, lalu tekan lagi tombolnya.", "Unduh dari Microsoft" } },
        };
    }
}
