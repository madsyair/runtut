// Plays Word for the INSTALLED add-in on real Windows: created over COM as Word does it, with the real pane in WebView2.
// UjiWord.exe <folder for pictures>, as a normal user, after Runtut-Word-…-Setup.exe /S
using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Xml.Linq;
using Runtut;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

public class Languages { public int LanguageID(int what) { return 1057; } }
public class OpenWindow : FWindow { public int Hwnd; }
public class Word16 : FWord { public string Version = "16.0"; public FNone Documents = new FNone { Count = 1 }; public Languages LanguageSettings = new Languages(); public OpenWindow ActiveWindow; }
public class TaskPane { public object ContentControl { get; set; } public int Width { get; set; } public bool Visible { get; set; } }
public class Button { public string Id { get; set; } }
public class Factory
{
    public Form Window;
    public TaskPane CreateCTP(string name, string title, object window)
    {
        var pane = (UserControl)Activator.CreateInstance(Type.GetTypeFromProgID(name, true));
        Window = new Form { Text = title, ClientSize = new Size(380, 760), StartPosition = FormStartPosition.Manual };
        Window.Controls.Add(pane);
        Window.Show();
        return new TaskPane { ContentControl = pane };
    }
}

static class UjiWord
{
    static int failed;
    static void Ok(bool yes, string what) { Console.WriteLine((yes ? "ok      " : "FAILED  ") + what); if (!yes) failed++; }
    static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Runtut");

    [STAThread]
    static int Main(string[] args)
    {
        // The installed add-in is tested, not a copy beside this program (run.cmd removes those).
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
        {
            string home = Environment.GetEnvironmentVariable("RUNTUT_HOME") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Runtut");
            string file = Path.Combine(home, new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(file) ? Assembly.LoadFrom(file) : null;
        };
        Console.OutputEncoding = new UTF8Encoding(false);
        Directory.CreateDirectory(args[0]);
        System.Threading.SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
        var job = Work(args[0]);
        while (!job.IsCompleted) { Application.DoEvents(); System.Threading.Thread.Sleep(5); }
        if (job.IsFaulted) Ok(false, "" + job.Exception);
        Console.WriteLine(failed == 0 ? "all right" : failed + " failed");
        return failed;
    }

    const string Marker = "Zebrafinch manuscripts";
    static async Task Work(string folder)
    {
        var doc = new FDoc("The datas shows that many student was absent [f:ADDIN ZOTERO_ITEM {}|(Smith, 2020)] in the first week.¶" + Marker + " are discussed in Table [f:REF x|3], and the datas is available on request.");
        var window = new OpenWindow { D = doc };
        var word = new Word16 { UndoRecord = new FUndo { D = doc }, ActiveWindow = window };
        var frame = new Form { Text = "Document1 - Word" };
        frame.Show();
        window.Hwnd = frame.Handle.ToInt32();
        var factory = new Factory();
        dynamic addIn = Activator.CreateInstance(Type.GetTypeFromProgID("Runtut.AddIn", true));
        Array none = new object[0];
        ((IDTExtensibility2)addIn).OnConnection(word, 0, null, ref none);
        ((ICustomTaskPaneConsumer)addIn).CTPFactoryAvailable(factory);
        var ribbon = XDocument.Parse(((IRibbonExtensibility)addIn).GetCustomUI("x"));
        foreach (var b in ribbon.Descendants().Where(x => x.Name.LocalName == "button")) Ok(addIn.GetLabel(new Button { Id = (string)b.Attribute("id") }) != (string)b.Attribute("id"), "button " + addIn.GetLabel(new Button { Id = (string)b.Attribute("id") }));

        addIn.OnButton(new Button { Id = "periksa" });
        var pane = factory.Window.Controls[0];
        WebView2 view = null;
        for (int i = 0; i < 600 && (view == null || view.CoreWebView2 == null); i++) { await Task.Delay(100); view = pane.Controls.OfType<WebView2>().FirstOrDefault(); }
        Ok(view != null && view.CoreWebView2 != null, "the pane opens " + (view == null && pane.Controls.Count > 0 ? pane.Controls[0].Text : ""));
        if (view == null || view.CoreWebView2 == null) return;
        Func<string, Task<string>> js = async code => await view.CoreWebView2.ExecuteScriptAsync(code);
        Func<string, string, int, Task<bool>> until = async (code, what, seconds) => { for (int i = 0; i < seconds * 10; i++) { if (await js(code) == "true") { Ok(true, what); return true; } await Task.Delay(100); } Ok(false, what + ": " + await js("document.getElementById('status').textContent")); return false; };
        Func<string, Task> picture = async name => { using (var f = File.Create(Path.Combine(folder, name + ".png"))) await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f); };
        await until("/^Diperiksa/.test(document.getElementById('status').textContent)", "checked after the ribbon button", 90);
        await picture("panel");
        Ok(int.Parse(await js("document.querySelectorAll('#list .it').length")) >= 3, "suggestions");
        await js("document.querySelector('#list .it .fix').click()");
        await until("/Sudah diganti/.test(document.getElementById('status').textContent)", "replaced", 10);
        Ok(doc.All.StartsWith("The data shows") && doc.All.Contains("ZOTERO_ITEM"), "in the document: " + doc.All.Substring(0, 30));
        // nothing but its own files
        Ok(await js("location.href") == "\"https://runtut.example/panel.html\"", "its own address");
        await js("window.__r='';fetch('https://example.com/').then(()=>window.__r='open',()=>window.__r='closed')");
        await until("window.__r==='closed'", "no other address", 15);
        await js("location.href='https://example.com/'"); await Task.Delay(1000);
        Ok((await js("location.href")).Contains("runtut.example"), "no other page");
        // a second document window
        var frame2 = new Form { Text = "Document2 - Word" }; frame2.Show();
        word.ActiveWindow = new OpenWindow { D = new FDoc("Another datas."), Hwnd = frame2.Handle.ToInt32() };
        addIn.OnButton(new Button { Id = "periksa" });
        var second = factory.Window.Controls[0]; WebView2 view2 = null;
        for (int i = 0; i < 600 && (view2 == null || view2.CoreWebView2 == null); i++) { await Task.Delay(100); view2 = second.Controls.OfType<WebView2>().FirstOrDefault(); }
        bool two = false; for (int i = 0; i < 600 && !two; i++) { await Task.Delay(100); two = (view2 != null && view2.CoreWebView2 != null) && await view2.CoreWebView2.ExecuteScriptAsync("/^Diperiksa/.test(document.getElementById('status').textContent)") == "true"; }
        Ok(two && second != pane, "a second window has a pane of its own");
        frame2.Close(); for (int i = 0; i < 120 && !second.IsDisposed; i++) await Task.Delay(100);
        Ok(second.IsDisposed, "the pane of a closed window ends");
        // the process that shows the page is ended
        int browser = (int)view.CoreWebView2.BrowserProcessId;
        foreach (var p in view.CoreWebView2.Environment.GetProcessInfos()) if (p.Kind == CoreWebView2ProcessKind.Renderer) try { System.Diagnostics.Process.GetProcessById(p.ProcessId).Kill(); } catch (Exception) { }
        for (int i = 0; i < 100 && !(pane.Controls.Count > 0 && pane.Controls[0] is LinkLabel); i++) await Task.Delay(100);
        Ok(pane.Controls.Count > 0 && pane.Controls[0] is LinkLabel, "a browser that ended is said");
        await Task.Delay(11000);
        string found = Search(Marker); Ok(found == "", "no words of the document in the data folder " + found);
        word.ActiveWindow = window; addIn.OnButton(new Button { Id = "periksa" }); view = null;
        for (int i = 0; i < 300 && (view == null || view.CoreWebView2 == null); i++) { await Task.Delay(100); view = pane.Controls.OfType<WebView2>().FirstOrDefault(); }
        await until("/^Diperiksa/.test(document.getElementById('status').textContent)", "and the button opens it again", 60);
        ((IDTExtensibility2)addIn).OnDisconnection(0, ref none);
        Ok(pane.IsDisposed, "all panes end with Word"); await Task.Delay(5000);
        found = Search(Marker); Ok(found == "", "nothing left there at the end " + found);
    }

    static string Search(string words)
    {
        string hits = "";
        byte[][] want = { Encoding.UTF8.GetBytes(words), Encoding.Unicode.GetBytes(words) };
        foreach (string f in Directory.GetFiles(Data, "*", SearchOption.AllDirectories))
            try
            {
                byte[] all; using (var s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) { all = new byte[s.Length]; int n = 0, k; while (n < all.Length && (k = s.Read(all, n, all.Length - n)) > 0) n += k; }
                string text = Encoding.GetEncoding(28591).GetString(all);
                if (want.Any(w => text.Contains(Encoding.GetEncoding(28591).GetString(w)))) hits += f.Substring(Data.Length) + " ";
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        return hits;
    }
}
