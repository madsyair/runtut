using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Web.Script.Serialization;
using Runtut;

static class Uji
{
    static int n, bad;
    static void Ok(bool yes, string what) { n++; if (!yes) { bad++; Console.WriteLine("FAIL " + what); } }
    static readonly JavaScriptSerializer J = new JavaScriptSerializer { MaxJsonLength = 1 << 24 };

    class Sesi
    {
        public FDoc D; public FWindow W; public FWord Word; public Setelan S; public Jembatan B; public List<Dictionary<string, object>> Got = new List<Dictionary<string, object>>(); int q; public string File0;
        public Sesi(string text, int lang = 1033, string file = null)
        {
            D = new FDoc(text, lang); W = new FWindow { D = D }; Word = new FWord { UndoRecord = new FUndo { D = D } };
            File0 = file ?? Path.Combine(Path.GetTempPath(), "runtut-uji-" + Guid.NewGuid().ToString("N"), "setelan.json");
            S = new Setelan(File0, "id"); B = new Jembatan(Word, W, S, m => Got.Add(J.Deserialize<Dictionary<string, object>>(J.Serialize(m))));
        }
        public Dictionary<string, object> Ask(string kind, params object[] rest)
        {
            var m = new Dictionary<string, object> { { "jenis", kind }, { "permintaan", ++q } }; for (int i = 0; i < rest.Length; i += 2) m[(string)rest[i]] = rest[i + 1];
            int before = Got.Count; B.Receive(J.Serialize(m)); return Got.Skip(before).LastOrDefault();
        }
        public Sesi Hello() { B.Receive("{\"jenis\":\"siap\"}"); return this; }
        public Sesi Check() { Hello(); Ask("periksa"); Run(); return this; }
        public void Run() { for (int i = 0; i < 100000 && B.Busy; i++) B.Tick(); }
        public List<Dictionary<string, object>> Of(string k) { return Got.Where(m => (string)m["jenis"] == k).ToList(); }
        public Dictionary<string, object> P(int i) { return Of("paragraf")[i]; }
        public string Reason(Dictionary<string, object> a) { object r; return (bool)a["berhasil"] ? "ok" : a.TryGetValue("alasan", out r) ? (string)r : "?"; }
        public string Change(int i, string old, string now, long late = 0, int nth = 0)
        {
            var p = P(i); var last = Of("berubah").LastOrDefault(m => Equals(m["id"], p["id"]) && m.ContainsKey("teks")) ?? p; string t = (string)last["teks"]; int a = -1; for (int k = 0; k <= nth; k++) a = t.IndexOf(old, a + 1, StringComparison.Ordinal);
            long ms = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds - late;
            return Reason(Ask("ganti", "waktu", ms, "run", p["run"], "id", p["id"], "hash", last["hash"], "awal", a, "akhir", a + old.Length, "lama", old, "baru", now));
        }
        public string Shown(int i) { return (string)Of("berubah").Last(m => Equals(m["id"], P(i)["id"]))["teks"]; }
    }

    /// <summary>For panel.mjs: the real C# side against the stand-in for Word, one JSON message per line; lines with ! steer the document.</summary>
    static int Talk()
    {
        Console.InputEncoding = Console.OutputEncoding = new System.Text.UTF8Encoding(false);
        var lines = new System.Collections.Concurrent.BlockingCollection<string>(); FDoc d = null; Jembatan b = null; FWindow w = null; string file = Path.Combine(Path.GetTempPath(), "runtut-uji-" + Guid.NewGuid().ToString("N"), "setelan.json");
        var o = new StreamWriter(Console.OpenStandardOutput(), new System.Text.UTF8Encoding(false)) { AutoFlush = true };
        new System.Threading.Thread(() => { var i = new StreamReader(Console.OpenStandardInput(), new System.Text.UTF8Encoding(false)); string l; while ((l = i.ReadLine()) != null) lines.Add(l); lines.Add("!end"); }) { IsBackground = true }.Start();
        bool mute = false;
        while (true)
        {
            string l;
            if (b != null && b.Busy) { if (!lines.TryTake(out l, 1)) { b.Tick(); continue; } } else l = lines.Take();
            if (l == "!end") { try { Directory.Delete(Path.GetDirectoryName(file), true); } catch (IOException) { } return 0; }
            if (!l.StartsWith("!")) { if (!mute) b.Receive(l); continue; }
            var x = J.Deserialize<Dictionary<string, object>>(l.Substring(1)); object v;
            if (x.TryGetValue("doc", out v)) { if (b != null) b.Dispose(); d = new FDoc((string)v, x.ContainsKey("lang") ? (int)x["lang"] : 1033); w = new FWindow { D = d }; b = new Jembatan(new FWord { UndoRecord = new FUndo { D = d } }, w, new Setelan(file, "id"), m => o.WriteLine(J.Serialize(m))); }
            if (x.TryGetValue("dialog", out v)) d.Dialog = (bool)v;
            if (x.TryGetValue("mute", out v)) mute = (bool)v;
            if (x.TryGetValue("track", out v)) d.Track = (bool)v;
            if (x.TryGetValue("protect", out v)) d.ProtectionType = (int)v;
            if (x.TryGetValue("find", out v)) { int a = d.All.IndexOf((string)v, StringComparison.Ordinal); d.Edit(a, a + ((string)v).Length, (string)x["now"]); }
            if (x.ContainsKey("look")) b.Look();
            if (x.TryGetValue("command", out v)) b.Command((string)v);
            if (x.ContainsKey("state")) o.WriteLine("!" + J.Serialize(new { text = d.All, selected = d.Selected, activated = w.Activated }));
        }
    }

    static int Main(string[] args)
    {
        if (args.Length > 0) return Talk();
        { // reading
            var s = new Sesi("The datas is here.¶¶Values [f:ADDIN ZOTERO_ITEM {long json}|(Smith, 2020)] were high in Table [f:REF x|3].¶A[n] note and [m:x+1] equation, [p] too.¶Old [d:dead ]new[i: words] and [h:secret ]shown.").Check();
            Ok(s.Of("mulai").Count == 1 && (string)s.Of("mulai")[0]["ragam"] == "us", "start");
            Ok((string)s.P(0)["teks"] == "The datas is here.", "plain");
            Ok(s.Of("paragraf").Count == 4, "empty paragraphs are left out " + s.Of("paragraf").Count);
            Ok((string)s.P(1)["teks"] == "Values (Smith, 2020) were high in Table 3.", "fields as their results: " + s.P(1)["teks"]);
            Ok((string)s.P(2)["teks"] == "A note and \ufffc equation, \ufffc too.", "note, equation, picture: " + s.P(2)["teks"]);
            Ok((string)s.P(3)["teks"] == "Old new words and shown.", "deleted and hidden text left out: " + s.P(3)["teks"]);
            Ok((bool)s.Of("selesai")[0]["lengkap"] && (string)s.Of("selesai")[0]["ragam"] == "us", "finished");
            Ok((int)s.P(1)["sebelum"] == (int)s.P(0)["id"], "order");
        }
        { // replacing keeps what is around it
            var s = new Sesi("The datas is here [f:REF x|Table 3] and the datas is there.¶Second paragraph.").Check();
            Ok(s.Change(0, "datas", "data", 0, 1) == "ok", "after a field"); Ok(s.D.All.EndsWith("and the data is there.\rSecond paragraph.\r"), "in its place: " + s.D.All);
            Ok(s.Change(0, "datas", "data") == "ok" && s.D.All.StartsWith("The data is here"), "the second change in the same paragraph");
            Ok(s.Shown(0) == "The data is here Table 3 and the data is there.", "the pane gets the new text");
            Ok(s.Word.UndoRecord.Steps.Count == 2 && s.D.Loose == "", "one step for Undo each");
            Ok(s.Change(0, "Table 3", "Table 4") == "field", "a field is not touched"); Ok(s.Change(0, "here Table", "there Table") == "ok" && s.D.All.Contains("is there "), "only the letters that differ count");
            Ok(s.Change(1, "Second", "The second") == "ok" && s.D.All.Contains("\rThe second paragraph"), "an insertion at the start: " + s.D.All);
            Ok(s.Change(1, "paragraph", "paragraphs") == "ok" && s.D.All.EndsWith("paragraphs.\r"), "an insertion after a letter");
            Ok(s.Change(1, "s.", ".") == "ok" && s.D.All.EndsWith("paragraph.\r"), "a deletion");
            int e = s.D.Edits; Ok(s.Change(0, "is", "are", 20000) == "terlambat" && s.D.Edits == e, "too late: nothing is changed");
            Ok(s.Change(0, "is", "a\u0007b") == "tidak-sah", "a control character"); Ok(s.Change(0, "is", new string('x', 301)) == "terlalu-panjang", "too long");
            Ok(s.D.Edits == e, "refusals change nothing");
        }
        { // the author edits between the check and the change
            var s = new Sesi("One datas here.¶Two datas here.¶Three datas here.").Check();
            s.D.Edit(0, 0, "New first words. "); s.D.InRecord = false; s.D.Loose = "";
            Ok(s.Change(1, "datas", "data") == "ok" && s.D.All.Contains("\rTwo data here.\r"), "typing above moves the places: " + s.D.All);
            Ok(s.Change(0, "datas", "data") == "berubah" && s.Shown(0) == "New first words. One datas here.", "an edited paragraph is sent again"); Ok(s.Change(0, "datas", "data") == "ok", "and can be changed then");
            int at = s.D.All.IndexOf("Three"); s.D.Edit(at, at + 6, "3¶ "); Ok(s.Change(2, "datas", "data") == "berubah" && s.Shown(2) == "3", "split: its first part " + s.Shown(2));
            s.D.Edit(0, 1, "n"); s.B.Look(); s.Run(); Ok((int)s.Of("keadaan").Last()["berubah"] >= 1, "changes are counted " + s.Of("keadaan").Last()["berubah"]);
            var before = s.D.All; int p2 = before.IndexOf("Two"); s.D.Edit(p2, before.IndexOf('\r', p2) + 1, ""); var a = s.Ask("bacaUlang", "run", s.P(1)["run"], "id", s.P(1)["id"]); Ok((bool)a["berhasil"], "read again");
           
        }
        { // tracked changes
            var s = new Sesi("The [d:old]datas is [i:very] here.").Check(); s.D.Track = true;
            Ok(s.Change(0, "datas", "data") == "ok" && s.Shown(0) == "The data is very here.", "with tracking on: " + s.Shown(0)); Ok(s.D.All.Contains("datas"), "the old letters stay as deleted text");
            Ok(s.Change(0, "ry he", "xx") == "revisi", "over the edge of an insertion"); Ok(s.Change(0, "very", "so") == "ok", "inside one insertion");
            var t = new Sesi("The da[d:xx]tas is here.").Check(); Ok((string)t.P(0)["teks"] == "The datas is here.", "joined over a deletion"); Ok(t.Change(0, "datas", "numbers") == "revisi", "over a deletion");
        }
        { // content controls
            var s = new Sesi("In [c:x|this datas] and [c:x:lock|that datas] and [c:MENDELEY_1|(Lee, 2019)] on [e:x|date] now.").Check(); string t = (string)s.P(0)["teks"];
            Ok(t == "In this datas and that datas and (Lee, 2019) on \ufffc now.", "controls: " + t);
            Ok(s.Change(0, "datas", "data") == "ok", "inside a control"); Ok(s.Change(0, "datas", "data") == "terkunci", "a locked one"); Ok(s.Change(0, "Lee", "Li") == "field", "a citation of Mendeley"); Ok(s.Change(0, "In this", "At that") == "field", "over its border");
        }
        { // states
            var s = new Sesi("Some text here.").Hello(); s.D.Dialog = true; s.B.Look(); Ok(s.Reason(s.Ask("periksa")) == "sibuk", "a dialog is open"); s.D.Dialog = false; s.D.ProtectionType = 3; s.Ask("periksa"); s.Run(); Ok((string)s.Of("mulai")[0]["keadaan"] == "hanya-baca" && s.Of("paragraf").Count == 1, "a protected document is read"); Ok(s.Change(0, "Some", "Any") == "hanya-baca", "but not changed");
            s.D.ProtectionType = -1; s.D.Deaf = true; Ok(s.Change(0, "Some", "Any") == "gagal", "Word did nothing: said"); s.D.Deaf = false; s.W.Closed = true; Ok(s.Reason(s.Ask("periksa")) == "tanpa-dokumen", "the document is closed");
            s.W.Closed = false; s.Ask("periksa"); s.D.Dialog = true; s.B.Tick(); s.D.Dialog = false; var f = s.Of("selesai").Last(); Ok(!(bool)f["lengkap"], "a dialog during the reading: said"); Ok(!s.B.Busy, "and it stops");
            var a = s.Ask("ganti", "run", 1, "id", 1); Ok(s.Reason(a) == "run-lama" , "an old run " + s.Reason(a)); Ok(s.Reason(s.Ask("apa")) == "tidak-sah", "an unknown message is answered"); int c = s.Got.Count; s.B.Receive("{\"jenis\":\"ganti\"}"); s.B.Receive("[1]"); s.B.Receive("nonsense{"); s.B.Receive(null); Ok(s.Got.Count == c, "without a number: dropped");
            s.Ask("periksa"); s.Run(); Ok(s.Reason(s.Ask("ganti", "run", s.Of("mulai").Last()["run"], "id", "x")) == "tidak-sah", "wrong kind"); var p = s.Of("paragraf").Last(); Ok(s.Reason(s.Ask("pilih", "run", p["run"], "id", p["id"], "hash", p["hash"], "awal", 5, "akhir", 9)) == "ok" && s.D.Selected[0] == 5 && s.D.Selected[1] == 9 && s.W.Scrolled == 1, "select"); Ok(s.Reason(s.Ask("pilih", "run", p["run"], "id", p["id"], "hash", p["hash"], "awal", 5, "akhir", 900)) == "berubah", "outside");
        }
        { // cancel, reload, order of messages
            var s = new Sesi(string.Concat(Enumerable.Range(0, 3000).Select(i => "Paragraph " + i + " has some datas in it.¶"))); s.Hello(); s.B.Command("periksa"); Ok((string)s.Got.Last()["perintah"] == "periksa", "a command"); s.Ask("periksa"); s.B.Tick(); int r = (int)s.Of("mulai")[0]["run"], half = s.Of("paragraf").Count;
            Ok(half > 0 && half < 3000, "in slices: " + half); s.B.Receive("{\"jenis\":\"batal\",\"run\":" + r + "}"); s.Run(); Ok(s.Of("paragraf").Count < 3000 && !(bool)s.Of("selesai")[0]["lengkap"], "cancelled"); Ok(s.Change(0, "datas", "data") == "ok", "what was read can still be changed");
            s.Hello(); Ok(s.Change(0, "datas", "data") == "run-lama", "after a reload old runs are over"); var t = new Sesi("x y z"); t.B.Command("periksa"); Ok(t.Got.Count == 0, "nothing before the pane listens"); t.Hello(); Ok(string.Join(" ", t.Got.Select(m => m["jenis"])) == "setelan kamus keadaan perintah", "then in order");
        }
        { // languages
            var s = new Sesi("The colour is red.¶The house is big.", 2057).Check(); Ok((string)s.Of("mulai")[0]["ragam"] == "gb" && (string)s.P(0)["ragam"] == "gb", "British"); s.S.Set("ragam", "us"); s.Ask("periksa"); s.Run(); Ok((string)s.Of("mulai")[1]["ragam"] == "us" && (string)s.Of("selesai")[1]["ragam"] == "gb", "the choice of the author goes first");
            var t = new Sesi("Ini teks.¶This is text.", 1057).Check(); Ok((string)t.P(0)["ragam"] == "" && (int)t.Of("selesai")[0]["bukanInggris"] == 2, "not marked as English: read and counted"); t.Ask("tandaiInggris", "ragam", "gb", "lingkup", "semua"); Ok(t.D.Content.LanguageID == 2057 && t.D.Loose == "", "marked, in one step");
        }
        { // long and strange paragraphs
            var s = new Sesi(new string('a', 10001) + "¶Fine.¶" + string.Concat(Enumerable.Range(0, 201).Select(i => "[i:a]b")) + "¶x[f:XE index|]y").Check(); var d = (Dictionary<string, object>)s.Of("selesai")[0]["dilewati"]; Ok((int)d["panjang"] == 1 && (int)d["revisi"] == 1, "skipped and counted"); Ok(s.Of("paragraf").Count == 2 && (string)s.P(1)["teks"] == "xy", "a field without a result");
            var t = new Sesi("Emoji \ud83d\ude00\ud83d\ude01 and datas.").Check(); Ok(t.Change(0, "\ud83d\ude00", "\ud83d\ude01") == "ok" && t.D.All.StartsWith("Emoji \ud83d\ude01\ud83d\ude01"), "no half characters");
        }
        { // a list of references: one field over many paragraphs
            var s = new Sesi("The datas is here.¶[f:ADDIN ZOTERO_BIBL x|Lee, A. (2019). The datas of one.¶Smith, B. (2020). The datas of two.¶Wu, C. (2021). The datas of three.]¶The end.").Check(); int k = s.Of("paragraf").FindIndex(m => ((string)m["teks"]).StartsWith("Smith"));
            Ok(k > 0 && s.Change(k - 1, "datas", "data") == "field" && s.Change(k, "datas", "data") == "field" && s.Change(k + 1, "datas", "data") == "field", "its first, middle and last paragraph are not changed: " + string.Join(" ", new[] { k - 1, k, k + 1 }.Select(x => s.Change(x, "datas", "data")))); Ok(s.Change(0, "datas", "data") == "ok" && s.Word.Options.SmartCutPaste, "outside it is; Word's option is put back");
            s = new Sesi("The datas is here."); s.Check(); s.Word.Options.Refuse = 1; Ok(s.Change(0, "datas", "data") == "ok" && s.Of("berubah").Count == 1, "Word refuses its option back: the change is still told");
            s = new Sesi(string.Concat(Enumerable.Repeat("[f:REF x|3] ", 4000)) + "here."); s.Hello(); int calls = s.D.Calls; s.Ask("periksa"); Ok(s.D.Calls - calls < 300, "thousands of fields are not read at once: " + (s.D.Calls - calls));
            var t = new Sesi("Many " + string.Concat(Enumerable.Repeat("[m:x] and ", 301)) + "here.¶Fine.").Check(); Ok(t.Of("paragraf").Count == 1 && (int)((Dictionary<string, object>)t.Of("selesai")[0]["dilewati"])["rumit"] == 1, "a paragraph with very many equations is left out");
        }
        foreach (var odd in new Exception[] { new UnauthorizedAccessException(), new ArgumentException(), new NotImplementedException(), new System.Reflection.TargetInvocationException(null) })
        { // errors that .NET does not hand over as COMException
            var s = new Sesi("One.¶Two.¶Three.").Hello(); s.Ask("periksa"); s.D.Odd = odd; s.Run(); Ok(s.Of("selesai").Count == 1 && !(bool)s.Of("selesai")[0]["lengkap"], "an odd error ends the check: " + odd.GetType().Name); s.B.Look(); s.Run(); s.D.Odd = null; s.Ask("periksa"); s.Run(); Ok((bool)s.Of("selesai").Last()["lengkap"], "and the next one works");
        }
        { // settings
            var s = new Sesi("Text.").Hello(); Ok(s.Reason(s.Ask("tambahKata", "kata", "Berumus")) == "ok" && (string)s.Of("kataBerubah")[0]["kata"] == "Berumus", "a word"); s.Ask("ubahSetelan", "kunci", "bidang", "nilai", "statistics"); s.Ask("abaikanAturan", "aturan", "quant-sing"); Ok(s.Reason(s.Ask("ubahSetelan", "kunci", "ragam", "nilai", "xx")) == "tidak-sah", "a wrong value");
            var t = new Sesi("Text.", 1033, s.File0).Hello(); var g = (Dictionary<string, object>)t.Of("setelan")[0]["isi"]; Ok((string)g["bidang"] == "statistics" && ((ArrayList)g["aturanDiabaikan"]).Count == 1 && ((ArrayList)t.Of("kamus")[0]["kata"]).Count == 1, "kept in the file");
            File.WriteAllText(s.File0, "{broken"); Ok(new Setelan(s.File0, "id").Field == "general", "a damaged file"); File.Delete(s.File0); Directory.CreateDirectory(s.File0); Ok(s.Reason(s.Ask("tambahKata", "kata", "Kata")) == "tidak-tersimpan" && !s.S.Words.Contains("Kata"), "cannot be stored: said, and not pretended"); Directory.Delete(Path.GetDirectoryName(s.File0), true);
            for (int i = 0; i < Setelan.MostWords; i++) s.S.Words.Add("w" + i); Ok(s.Reason(s.Ask("tambahKata", "kata", "Lagi")) == "kamus-penuh", "full"); s.Hello(); Ok(s.Of("kamus").Last()["dari"].Equals(21) && s.Of("kamus").All(m => J.Serialize(m).Length < 65536), "sent in parts");
            Ok(!File.Exists(s.File0), "no manuscript on the disk");
        }
        Console.WriteLine("addin: " + n + " checks, " + bad + " failed");
        return bad > 0 ? 1 : 0;
    }
}
