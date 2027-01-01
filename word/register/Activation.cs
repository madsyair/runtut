// Installed, but not at work in Word?  What Runtut can put right itself, and what it can only explain.
//   Word was still running, also without a window (Microsoft 365 starts it ahead of time): it reads its list of add-ins only when it starts.
//   Word has switched the add-in off (LoadBehavior 2, or its list of disabled items) after a crash or a failed start.
//   Word was opened as administrator: Windows then hides a user's own COM classes, and Word switches the add-in off for good.
using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Threading;
using Microsoft.Win32;

static partial class Program
{
    const string Settings = @"Software\Runtut";
    static readonly bool Indonesian = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "id";

    // ---------------------------------------------------------------- before the installation

    /// <summary>False if the installation should not go on.</summary>
    static bool Ready(bool seen)
    {
        string signedIn = SignedIn();
        if (seen && Elevated && signedIn != null && !signedIn.Equals(WindowsIdentity.GetCurrent().Name, StringComparison.OrdinalIgnoreCase)
            && !Ask("The installer runs as " + WindowsIdentity.GetCurrent().Name + ", but you are signed in as " + signedIn + ". Runtut would not appear in your Word.\n\nChoose Cancel, then open the installer with a double click, not with \"Run as administrator\".",
                "Installer ini berjalan sebagai " + WindowsIdentity.GetCurrent().Name + ", padahal Anda masuk sebagai " + signedIn + ". Runtut tidak akan muncul di Word Anda.\n\nPilih Cancel/Batal, lalu buka installer dengan klik dua kali, bukan dengan \"Run as administrator\".", 0x31))
            return false;
        if (seen) CloseWord();
        return true;
    }

    /// <summary>True when no Word is left.</summary>
    static bool CloseWord()
    {
        while (true)
        {
            var running = Words();
            if (running.Count == 0) return true;
            if (running.Any(HasWindow))
            {
                if (!Ask("Word is still open. Close it, then choose OK.", "Word masih terbuka. Tutup dahulu, lalu pilih OK.", 0x41)) return false;
                continue;
            }
            // It may also be another program's Word, so it is not ended without a question.
            if (!Ask("Word is still running in the background, without a window. Until it ends, this change does not take effect. End it now?\n\nChoose No if another program is working with Word at this moment.",
                "Word masih berjalan di latar belakang, tanpa jendela. Selama belum berhenti, perubahan ini belum berlaku. Hentikan sekarang?\n\nPilih No/Tidak jika ada program lain yang sedang memakai Word.", 0x44)) return false;
            foreach (var p in running.Where(p => !HasWindow(p)))
                try { p.Kill(); p.WaitForExit(5000); }
                catch (Exception e) when (e is Win32Exception || e is InvalidOperationException) { }
            if (Words().Any(p => !HasWindow(p))) return false;
        }
    }

    static List<Process> Words()
    {
        int session = Process.GetCurrentProcess().SessionId;
        return Process.GetProcessesByName("WINWORD").Where(p => p.SessionId == session).ToList();
    }

    static bool HasWindow(Process p)
    {
        bool found = false;
        EnumWindows((w, _) =>
        {
            int id;
            GetWindowThreadProcessId(w, out id);
            if (id == p.Id && IsWindowVisible(w)) found = true;
            return !found;
        }, IntPtr.Zero);
        return found;
    }

    /// <summary>COMPUTER\user at this screen, or null.</summary>
    static string SignedIn()
    {
        Func<int, string> ask = what =>
        {
            IntPtr text;
            int size;
            if (!WTSQuerySessionInformation(IntPtr.Zero, -1, what, out text, out size)) return "";
            try { return Marshal.PtrToStringUni(text); }
            finally { WTSFreeMemory(text); }
        };
        string user = ask(5), domain = ask(7);
        return user == "" ? null : domain + "\\" + user;
    }

    // ---------------------------------------------------------------- repair

    /// <summary>Undo that Word has switched the add-in off.  Only entries of Runtut are touched.  Returns what was found.</summary>
    static List<string> SwitchOn()
    {
        var found = new List<string>();
        using (var k = Registry.CurrentUser.OpenSubKey(AddInKey))
        {
            object load = k == null ? null : k.GetValue("LoadBehavior");
            if (!Equals(load, 3)) found.Add(k == null ? "not registered" : "LoadBehavior " + (load ?? "missing"));
        }
        foreach (var list in new[] { "DisabledItems", "StartupItems", "CrashingAddinList" })
            using (var k = Registry.CurrentUser.OpenSubKey(Resiliency + "\\" + list, true))
                if (k != null)
                    foreach (var name in k.GetValueNames())
                        if (IsOurs(name) || IsOurs(Text(k.GetValue(name))))
                        {
                            k.DeleteValue(name, false);
                            found.Add("in Word's " + list);
                        }
        return found;
    }

    static bool IsOurs(string text) { return text.IndexOf("runtut", StringComparison.OrdinalIgnoreCase) >= 0; }

    /// <summary>Word keeps the file and the name of a disabled add-in as UTF-16 inside binary data.</summary>
    static string Text(object value)
    {
        var bytes = value as byte[];
        if (bytes == null) return Convert.ToString(value, CultureInfo.InvariantCulture);
        return Encoding.Unicode.GetString(bytes) + (bytes.Length > 1 ? Encoding.Unicode.GetString(bytes, 1, bytes.Length - 1) : "");
    }

    // ---------------------------------------------------------------- Runtut.exe: open Word, with Runtut

    static int Open()
    {
        if (HandOver()) return 0;
        if (Loaded()) { StartWord(); return 0; }
        var found = SwitchOn();
        Register();
        if (Words().Count > 0 && !Connect())
        {
            // Not before it is closed: on its way out Word may switch the add-in off again.
            CloseWord();
            found.AddRange(SwitchOn());
            Register();
        }
        try { StartWord(); }
        catch (Win32Exception)
        {
            Tell(new[] { "Word for Windows was not found on this computer. Runtut does not work in Word on the web.",
                "Word untuk Windows tidak ditemukan di komputer ini. Runtut tidak bekerja di Word versi web." }, found);
            return 2;
        }
        // Word may first ask to sign in; what counts is the time since its window is there.
        for (int waited = 0, shown = 0; waited < 180 && shown < 20; waited++)
        {
            Thread.Sleep(1000);
            if (Loaded()) return 0;
            if (Words().Any(HasWindow)) shown++;
            if (shown > 5 && Connect()) return 0;
            if (waited == 179 && shown == 0) return 0;
        }
        var why = Obstacles().FirstOrDefault();
        if (why == null)
        {
            // Word can only be spoken to after its window has lost the focus once: this question does that.
            if (!Ask("Runtut is installed, but Word has not started it. Switch it on now?", "Runtut sudah terpasang, tetapi Word belum menjalankannya. Aktifkan sekarang?", 0x44)) return 2;
            for (int i = 0; i < 10; i++)
            {
                if (Loaded() || Connect()) return 0;
                Thread.Sleep(1000);
            }
            why = new[] { "Word did not start Runtut. Close Word completely, restart Windows, and open Runtut from the Start menu.",
                "Word tidak menjalankan Runtut. Tutup Word sepenuhnya, mulai ulang Windows, lalu buka Runtut dari menu Start." };
        }
        Tell(why, found);
        return 2;
    }

    static void StartWord() { using (Process.Start(new ProcessStartInfo("winword.exe") { UseShellExecute = true })) { } }

    /// <summary>A program that runs as administrator would open Word as administrator, without Runtut.  Windows' own desktop
    /// starts it as the user.</summary>
    static bool HandOver()
    {
        if (!Elevated || AlwaysElevated) return false;
        using (var k = Registry.CurrentUser.CreateSubKey(Settings))
        {
            long now = DateTime.UtcNow.Ticks, before;
            long.TryParse(k.GetValue("HandedOver") as string, out before);
            k.SetValue("HandedOver", now.ToString(CultureInfo.InvariantCulture));
            if (now - before < TimeSpan.TicksPerMinute) return false; // the desktop itself is elevated: once is enough
        }
        string windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
        using (Process.Start(new ProcessStartInfo(Path.Combine(windows, "explorer.exe"), "\"" + Path.Combine(Home, "Runtut.exe") + "\"") { UseShellExecute = false })) { }
        return true;
    }

    /// <summary>The add-in notes the Word it runs in (AddIn.cs).</summary>
    static bool Loaded()
    {
        using (var k = Registry.CurrentUser.OpenSubKey(Settings))
        {
            object id = k == null ? null : k.GetValue("RunsIn");
            return id is int && Words().Any(p => p.Id == (int)id);
        }
    }

    /// <summary>The tick in Word's own list of COM add-ins, set in the Word that is running.</summary>
    static bool Connect()
    {
        bool done = false;
        var job = new Thread(() =>
        {
            try
            {
                object word = Marshal.GetActiveObject("Word.Application");
                object addIns = Get(word, "COMAddIns");
                Call(addIns, "Update");
                object ours = Call(addIns, "Item", AddInName);
                if (!(bool)Get(ours, "Connect"))
                    ours.GetType().InvokeMember("Connect", System.Reflection.BindingFlags.SetProperty, null, ours, new object[] { true });
                done = (bool)Get(ours, "Connect");
            }
            catch (Exception e) { connectError = (e.InnerException ?? e).Message; }
        }) { IsBackground = true };
        job.SetApartmentState(ApartmentState.STA);
        job.Start();
        return job.Join(15000) && done; // Word does not answer while it shows a dialog
    }
    static string connectError;

    static object Get(object o, string name) { return o.GetType().InvokeMember(name, System.Reflection.BindingFlags.GetProperty, null, o, null); }
    static object Call(object o, string name, params object[] args)
    {
        return o.GetType().InvokeMember(name, System.Reflection.BindingFlags.InvokeMethod | System.Reflection.BindingFlags.GetProperty, null, o, args);
    }

    // ---------------------------------------------------------------- what only a person can change

    const string Office = @"Software\Microsoft\Office\16.0\Word\";
    /// <summary>From the administrator of the computer or of the domain, and from Microsoft's cloud policy service.</summary>
    static readonly string[] PolicyPlaces = { @"Software\Policies\Microsoft\Office\16.0\", @"Software\Policies\Microsoft\Cloud\Office\16.0\" };

    static object Read(RegistryKey root, string key, string name) { using (var k = root.OpenSubKey(key)) return k == null ? null : k.GetValue(name); }

    /// <summary>Settings that keep Word from loading the add-in, in English and Indonesian.  They are for security, so they are not changed here.</summary>
    static List<string[]> Obstacles()
    {
        var all = new List<string[]>();
        Func<string, string, object> policy = (key, name) => PolicyPlaces.Select(p => Read(Registry.CurrentUser, p + @"Word\" + key, name) ?? Read(Registry.LocalMachine, p + @"Word\" + key, name)).FirstOrDefault(v => v != null);
        object allowed = policy(@"Resiliency\AddinList", AddInName);
        if (Equals(Convert.ToString(allowed), "0") || Equals(policy("Resiliency", "RestrictToList"), 1) && allowed == null)
            all.Add(new[] { "The administrator of this computer only allows certain add-ins in Word. Ask for Runtut.AddIn to be allowed.",
                "Pengelola komputer ini hanya mengizinkan add-in tertentu di Word. Mintalah agar Runtut.AddIn diizinkan." });
        foreach (var x in new[] {
            new[] { "DisableAllAddins", "switches off all add-ins", "mematikan semua add-in", "Disable all Application Add-ins" },
            new[] { "RequireAddinSig", "only allows add-ins with a digital signature, which Runtut does not have yet", "hanya mengizinkan add-in bertanda tangan digital, yang belum dimiliki Runtut", "Require Application Add-ins to be signed by Trusted Publisher" } })
        {
            if (Equals(policy("Security", x[0]), 1))
                all.Add(new[] { "The administrator of this computer " + x[1] + ". Please ask the administrator.", "Pengelola komputer ini " + x[2] + ". Silakan hubungi pengelolanya." });
            else if (Equals(Read(Registry.CurrentUser, Office + "Security", x[0]), 1))
                all.Add(new[] { "A setting in Word " + x[1] + ". It is in File > Options > Trust Center > Trust Center Settings > Add-ins: \"" + x[3] + "\".",
                    "Ada pengaturan Word yang " + x[2] + ". Letaknya di File > Options > Trust Center > Trust Center Settings > Add-ins: \"" + x[3] + "\"." });
        }
        if (!AlwaysElevated)
            foreach (var root in new[] { Registry.CurrentUser, Registry.LocalMachine })
                using (var k = root.OpenSubKey(@"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers"))
                    if (k != null)
                        foreach (var name in k.GetValueNames().Where(n => n.EndsWith("WINWORD.EXE", StringComparison.OrdinalIgnoreCase) && Text(k.GetValue(n)).Contains("RUNASADMIN")))
                            all.Add(new[] { "Word is set to always run as administrator, and Windows then hides Runtut from it. Right-click WINWORD.EXE, choose Properties > Compatibility, and clear \"Run this program as an administrator\".\n\n" + name,
                                "Word diatur untuk selalu berjalan sebagai administrator, sehingga Windows menyembunyikan Runtut darinya. Klik kanan WINWORD.EXE, pilih Properties > Compatibility, lalu hapus centang \"Run this program as an administrator\".\n\n" + name });
        return all;
    }

    // ---------------------------------------------------------------- does it start?

    static int Starts()
    {
        try { foreach (var c in Classes) Activator.CreateInstance(Type.GetTypeFromProgID(c[0], true)); return 0; }
        catch (Exception e) { return Marshal.GetHRForException(e.InnerException ?? e); }
    }

    /// <summary>"starts", or what went wrong.  Beside the add-in it would be found even if its registration were wrong; Word
    /// has only the registration.  So a copy of this program elsewhere tries it.</summary>
    static string StartsElsewhere()
    {
        string folder = Path.Combine(Path.GetTempPath(), "Runtut-" + Guid.NewGuid().ToString("N")), copy = Path.Combine(folder, "Runtut.exe");
        try
        {
            Directory.CreateDirectory(folder);
            File.Copy(Path.Combine(Home, "Runtut.exe"), copy);
            using (var p = Process.Start(new ProcessStartInfo(copy, "/starts") { UseShellExecute = false }))
            {
                if (!p.WaitForExit(60000)) { p.Kill(); return "no answer"; }
                return p.ExitCode == 0 ? "starts" : "0x" + p.ExitCode.ToString("X8") + " " + new Win32Exception(p.ExitCode).Message;
            }
        }
        finally
        {
            Try(() => { File.Delete(copy); Directory.Delete(folder); });
        }
    }

    /// <summary>What is unusual in the name of the folder, without giving the name.</summary>
    static IEnumerable<string> Peculiar()
    {
        if (Home.Contains(" ")) yield return "spaces";
        if (Home.Any(c => c > 126)) yield return "letters beyond ASCII";
        if (Home.IndexOfAny("#%&;'+".ToCharArray()) >= 0) yield return "symbols";
        if (Home.StartsWith(@"\\")) yield return "on a network";
    }

    /// <summary>Starts a Word that nobody sees, which loads no add-ins by itself, and lets it load Runtut: only then does Word
    /// say what is wrong.</summary>
    static List<string> AskWord()
    {
        var lines = new List<string>();
        var before = Words().Select(p => p.Id).ToList();
        var job = new Thread(() =>
        {
            object word = null;
            try
            {
                word = Activator.CreateInstance(Type.GetTypeFromProgID("Word.Application", true));
                object addIns = Get(word, "COMAddIns");
                for (int i = 1, n = (int)Get(addIns, "Count"); i <= n; i++)
                {
                    object a = Call(addIns, "Item", i);
                    string id = "" + Get(a, "ProgId");
                    lines.Add("  known to Word: " + id + (Read(Registry.CurrentUser, @"Software\Microsoft\Office\Word\Addins\" + id, "LoadBehavior") != null ? " (this user)" : ""));
                }
                object ours = Call(addIns, "Item", AddInName);
                try { ours.GetType().InvokeMember("Connect", System.Reflection.BindingFlags.SetProperty, null, ours, new object[] { true }); }
                catch (Exception e)
                {
                    e = e.InnerException ?? e;
                    lines.Add("  Word: 0x" + Marshal.GetHRForException(e).ToString("X8") + " " + e.Message);
                }
                lines.Add("  loaded in a hidden Word: " + Get(ours, "Connect"));
                foreach (var p in Words().Where(p => !before.Contains(p.Id)))
                    lines.Add("  in it: " + string.Join(", ", p.Modules.Cast<ProcessModule>().Select(m => m.ModuleName)
                        .Where(m => new[] { "mscoree.dll", "mscoreei.dll", "clr.dll", "mscorwks.dll", "runtut.addin.dll" }.Contains(m.ToLowerInvariant()))));
            }
            catch (Exception e) { lines.Add("  " + (e.InnerException ?? e).Message); }
            finally
            {
                if (word != null) try { Call(word, "Quit", 0); } catch (Exception) { }
            }
        }) { IsBackground = true };
        job.SetApartmentState(ApartmentState.STA);
        job.Start();
        bool ended = job.Join(60000);
        var all = new List<string> { "hidden Word" + (ended ? ":" : ": no answer") };
        all.AddRange(lines.ToArray());
        for (int i = 0; i < 20 && Words().Any(p => !before.Contains(p.Id)); i++) Thread.Sleep(500);
        return all;
    }

    static void Tell(string[] why, List<string> found)
    {
        string file = Report(found);
        if (Ask(why[0] + "\n\nOpen a report that you can send along with a question about this?", why[1] + "\n\nBuka laporan yang bisa Anda kirim jika bertanya tentang hal ini?", 0x34))
            using (Process.Start(new ProcessStartInfo("notepad.exe", "\"" + file + "\"") { UseShellExecute = false })) { }
    }

    /// <summary>check.txt beside the add-in's log: no contents of documents, no names of them.</summary>
    static string Report(List<string> found)
    {
        var lines = new List<string> { "Runtut " + typeof(Program).Assembly.GetName().Version.ToString(3) + ", " + DateTime.Now.ToString("s") };
        Action<string, object> add = (name, value) => lines.Add(name + ": " + (value ?? "-"));
        add("Windows", Read(Registry.LocalMachine, @"Software\Microsoft\Windows NT\CurrentVersion", "CurrentBuild") + (Environment.Is64BitOperatingSystem ? " 64-bit" : " 32-bit"));
        const string run = @"Software\Microsoft\Office\ClickToRun\Configuration";
        using (var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, Environment.Is64BitOperatingSystem ? RegistryView.Registry64 : RegistryView.Default))
        {
            add("Office", Read(machine, run, "VersionToReport") + " " + Read(machine, run, "Platform") + " " + Read(machine, run, "ProductReleaseIds"));
            add("Word", Read(machine, @"Software\Microsoft\Windows\CurrentVersion\App Paths\Winword.exe", ""));
        }
        add("this program is elevated", Elevated);
        add("Word running", string.Join(", ", Words().Select(p => p.Id + (HasWindow(p) ? " with a window" : " without a window"))));
        add("Runtut loaded", Loaded());
        add("found and repaired", string.Join(", ", found));
        add("LoadBehavior now", Read(Registry.CurrentUser, AddInKey, "LoadBehavior"));
        add("answer of Word", connectError);
        add("add-in, from another folder", StartsElsewhere());
        add("folder", string.Join(", ", Peculiar()));
        if (Words().Count == 0) lines.AddRange(AskWord());
        string word = Read(Registry.LocalMachine, @"Software\Microsoft\Windows\CurrentVersion\App Paths\Winword.exe", "") as string;
        add("WINWORD.EXE.config", word != null && File.Exists(word.Trim('"') + ".config"));
        foreach (DictionaryEntry v in Environment.GetEnvironmentVariables())
            if (((string)v.Key).StartsWith("COMPLUS_", StringComparison.OrdinalIgnoreCase) || ((string)v.Key).StartsWith("COR_", StringComparison.OrdinalIgnoreCase)) add("" + v.Key, v.Value);
        foreach (var root in new[] { Registry.CurrentUser, Registry.LocalMachine })
            foreach (var policies in PolicyPlaces)
                foreach (var key in new[] { @"Word\Security", @"Word\Resiliency", @"Word\Resiliency\AddinList", @"Common\Security", @"Common\COM Compatibility" })
                    using (var k = root.OpenSubKey(policies + key))
                        if (k != null)
                            foreach (var name in k.GetValueNames()) if (k.GetValueKind(name) == RegistryValueKind.DWord) add("policy " + key + " " + name, k.GetValue(name));
        add("WebView2 Runtime", HasWebView());
        foreach (var o in Obstacles()) add("obstacle", o[0].Replace("\n", " "));
        using (var k = Registry.CurrentUser.OpenSubKey(Resiliency + @"\DisabledItems")) add("other disabled items", k == null ? 0 : k.ValueCount);
        string log = Path.Combine(Local, @"Runtut\log.txt");
        lines.Add("");
        lines.Add("log.txt:");
        lines.AddRange(File.Exists(log) ? File.ReadAllLines(log).Reverse().Take(40).Reverse() : new[] { "-" });
        Directory.CreateDirectory(Path.GetDirectoryName(log));
        string file = Path.Combine(Path.GetDirectoryName(log), "check.txt");
        File.WriteAllLines(file, lines);
        return file;
    }

    // ---------------------------------------------------------------- the Start menu

    static readonly string Shortcut = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Runtut.lnk");

    static void AddShortcut()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Shortcut));
        var link = (IShellLink)new ShellLink();
        var file = Path.Combine(Home, "Runtut.exe");
        if (Home.IndexOf('%') < 0) { link.SetPath(file); link.SetWorkingDirectory(Home); }
        else                            // Windows would read "%TEMP%" in a folder's name as a variable; an item list names the file itself
        {
            var item = ILCreateFromPath(file);
            if (item == IntPtr.Zero) throw new FileNotFoundException(file);
            try { link.SetIDList(item); } finally { ILFree(item); }
        }
        link.SetDescription(Indonesian ? "Membuka Word dengan Runtut, dan mengaktifkan Runtut jika Word mematikannya" : "Opens Word with Runtut, and switches Runtut on if Word has switched it off");
        ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(Shortcut, true);
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, EntryPoint = "ILCreateFromPathW")] static extern IntPtr ILCreateFromPath(string file);
    [DllImport("shell32.dll")] static extern void ILFree(IntPtr item);

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }
    /// <summary>In the order of Windows' own IShellLinkW; what is not used has no arguments here.</summary>
    [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellLink
    {
        void GetPath(); void GetIDList(); void SetIDList(IntPtr item); void GetDescription();
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetWorkingDirectory();
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string folder);
        void GetArguments(); void SetArguments(); void GetHotkey(); void SetHotkey(); void GetShowCmd(); void SetShowCmd(); void GetIconLocation(); void SetIconLocation(); void SetRelativePath(); void Resolve();
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
    }

    // ---------------------------------------------------------------- Windows

    delegate bool WindowSeen(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowSeen seen, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window, out int process);
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode, EntryPoint = "WTSQuerySessionInformationW")] static extern bool WTSQuerySessionInformation(IntPtr server, int session, int what, out IntPtr text, out int size);
    [DllImport("wtsapi32.dll")] static extern void WTSFreeMemory(IntPtr text);
}
