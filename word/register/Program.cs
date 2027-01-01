// Registers the add-in with Word for the current Windows user, as Word expects of COM add-ins.
//   Runtut.exe             open Word with Runtut, and repair what keeps it out (Activation.cs); exit code 2 if it stayed out
//   Runtut.exe /check      write %LOCALAPPDATA%\Runtut\check.txt, for questions about that
//   Runtut.exe /ready LEVEL  for the installers: Word closed; exit code 1 to stop.  LEVEL as below
//   Runtut.exe /install    exit code 0 done, 3 done but the WebView2 Runtime is missing, 1 failed (see error.log)
//   Runtut.exe /uninstall
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Threading;
using Microsoft.Win32;

static partial class Program
{
    const string AddInName = "Runtut.AddIn", Library = "Runtut.AddIn.dll";
    const string AddInKey = @"Software\Microsoft\Office\Word\Addins\" + AddInName;
    const string Resiliency = @"Software\Microsoft\Office\16.0\Word\Resiliency";
    /// <summary>name in the registry, class, id; the ids stand in the source of the add-in too</summary>
    static readonly string[][] Classes =
    {
        new[] { AddInName, "Runtut.AddIn", "{6B0B7C52-3C0E-4E59-9C6E-0F1D7D5A2E91}" },
        new[] { "Runtut.Pane", "Runtut.Pane", "{A9C1D3B7-5E0F-4B7E-8B1C-2D6E4F90C3A5}" },
    };
    static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;

    static int Main(string[] args)
    {
        string mode = args.Length > 0 ? args[0].ToLowerInvariant() : "";
        try
        {
            if (mode == "/install") return Install();
            bool seen = args.Length > 1 && args[1] == "5";
            if (mode == "/open") return Words().Count > 0 ? 1 : 0;
            if (mode == "/close") return CloseWord() ? 0 : 1;
            if (mode == "/ready") return Ready(seen) ? 0 : 1;
            if (mode == "/uninstall") { Unregister(); return 0; }
            if (mode == "/starts") return Starts();
            if (mode == "/check") { Report(new System.Collections.Generic.List<string>()); return 0; }
            return Open();
        }
        catch (Exception e)
        {
            try { File.WriteAllText(Path.Combine(Home, "error.log"), DateTime.Now.ToString("s") + " " + e); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            return 1;
        }
    }

    static int Install()
    {
        Unregister();
        SwitchOn();
        Register();
        AddShortcut();
        // Does Windows find and start what was registered?  If this runs as administrator but Word will not, there is no telling.
        if (!Elevated || AlwaysElevated)
        {
            string answer = StartsElsewhere();
            if (answer != "starts") throw new InvalidOperationException(answer);
        }
        return HasWebView() ? 0 : 3;
    }

    // ---------------------------------------------------------------- registration

    static readonly bool Elevated = new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator);

    /// <summary>With user account control switched off every program of an administrator is elevated, Word too.</summary>
    static bool AlwaysElevated
    {
        get
        {
            using (var k = Registry.LocalMachine.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Policies\System"))
                return Elevated && k != null && Equals(k.GetValue("EnableLUA"), 0);
        }
    }

    /// <summary>The part of the registry for this user, for 64-bit and for 32-bit Word.  Elevated programs only look at the
    /// part for the whole computer, so there too when Word is always one.</summary>
    static void EachView(Action<RegistryKey> job)
    {
        foreach (var hive in AlwaysElevated ? new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine } : new[] { RegistryHive.CurrentUser })
            foreach (var view in Environment.Is64BitOperatingSystem ? new[] { RegistryView.Registry64, RegistryView.Registry32 } : new[] { RegistryView.Registry32 })
                using (var root = RegistryKey.OpenBaseKey(hive, view)) job(root);
    }

    static void Register()
    {
        string file = Path.Combine(Home, Library), assembly = AssemblyName.GetAssemblyName(file).FullName;
        EachView(user =>
        {
            foreach (var c in Classes)
            {
                using (var k = user.CreateSubKey(@"Software\Classes\" + c[0]))
                {
                    k.SetValue("", "Runtut");
                    using (var id = k.CreateSubKey("CLSID")) id.SetValue("", c[2]);
                }
                using (var k = user.CreateSubKey(@"Software\Classes\CLSID\" + c[2]))
                {
                    k.SetValue("", "Runtut");
                    using (var id = k.CreateSubKey("ProgId")) id.SetValue("", c[0]);
                    using (var s = k.CreateSubKey("InprocServer32"))
                    {
                        s.SetValue("", "mscoree.dll");
                        s.SetValue("ThreadingModel", "Both");
                        s.SetValue("Class", c[1]);
                        s.SetValue("Assembly", assembly);
                        s.SetValue("RuntimeVersion", "v4.0.30319");
                        s.SetValue("CodeBase", "file:///" + file.Replace('\\', '/')); // as it is: .NET does not find a folder written with %20
                    }
                }
            }
        });
        using (var k = Registry.CurrentUser.CreateSubKey(AddInKey))
        {
            k.SetValue("FriendlyName", "Runtut");
            k.SetValue("Description", "Checker for academic English");
            k.SetValue("LoadBehavior", 3, RegistryValueKind.DWord); // load when Word starts
        }
        // Word switches an add-in off after a slow start or a crash of its own; this is its list of exceptions.
        using (var k = Registry.CurrentUser.CreateSubKey(Resiliency + @"\DoNotDisableAddinList")) k.SetValue(AddInName, 1, RegistryValueKind.DWord);
    }

    /// <summary>What Windows holds on to for a moment is tried again, or the installation would end half done.</summary>
    static void Unregister()
    {
        Try(() => EachView(user =>
        {
            foreach (var c in Classes)
            {
                user.DeleteSubKeyTree(@"Software\Classes\" + c[0], false);
                user.DeleteSubKeyTree(@"Software\Classes\CLSID\" + c[2], false);
            }
        }));
        Registry.CurrentUser.DeleteSubKeyTree(AddInKey, false);
        using (var k = Registry.CurrentUser.OpenSubKey(Resiliency + @"\DoNotDisableAddinList", true)) if (k != null) k.DeleteValue(AddInName, false);
        Try(() => File.Delete(Shortcut));
    }

    /// <summary>The pane is shown by the browser engine that Windows 11 and Microsoft 365 bring along.</summary>
    static bool HasWebView()
    {
        const string id = @"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
        var places = new[] { Tuple.Create(RegistryHive.LocalMachine, RegistryView.Registry32), Tuple.Create(RegistryHive.LocalMachine, RegistryView.Default),
            Tuple.Create(RegistryHive.CurrentUser, RegistryView.Default) };
        return places.Any(p =>
        {
            using (var root = RegistryKey.OpenBaseKey(p.Item1, p.Item2))
            using (var k = root.OpenSubKey(@"Software\" + id))
            {
                var version = k == null ? null : k.GetValue("pv") as string;
                return !string.IsNullOrEmpty(version) && version != "0.0.0.0";
            }
        });
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int MessageBox(IntPtr owner, string text, string title, int kind);
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

    static bool Ask(string english, string indonesian, int kind)
    {
        const int foreground = 0x10000, topmost = 0x40000, yes = 6, ok = 1;
        int answer = MessageBox(IntPtr.Zero, Indonesian ? indonesian : english, "Runtut", kind | foreground | topmost);
        return answer == yes || answer == ok;
    }

    /// <summary>Windows may hold on to files for a moment, above all on ARM.</summary>
    static void Try(Action job)
    {
        for (int i = 0; i < 10; i++)
            try { job(); return; }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is InvalidOperationException || e is System.ComponentModel.Win32Exception) { Thread.Sleep(500); }
    }
}
