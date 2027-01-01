// The conversation between the pane and the document (docs/rancangan-addin.md, "Jembatan").  Knows nothing of the browser
// control, so the tests drive it without one.  Everything runs in the thread of Word's window.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;

namespace Runtut
{
    public class Jembatan : IDisposable
    {
        const int Slice = 40, Largest = 65536;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = Largest * 2, RecursionLimit = 5 };
        readonly dynamic window, word;
        readonly Action<object> post;
        readonly Setelan settings;
        readonly Queue<string> commands = new Queue<string>();
        readonly Dictionary<int, Paragraf> paragraphs = new Dictionary<int, Paragraf>();
        bool ready, cancelled;
        int run, next;
        Naskah text;
        IEnumerator<bool> reading, counting;
        int read;                    // paragraphs of the document at the last check

        public Jembatan(object word, object window, Setelan settings, Action<object> post)
        {
            this.word = word;
            this.window = window;
            this.settings = settings;
            this.post = post;
            settings.Changed += SettingsChanged;
        }

        public void Dispose()
        {
            settings.Changed -= SettingsChanged;
            Forget();
            ready = false;
        }

        void Forget() { reading = counting = null; paragraphs.Clear(); text = null; }

        /// <summary>True while Tick has something to do.</summary>
        public bool Busy { get { return reading != null || counting != null; } }

        static Dictionary<string, object> M(string kind, params object[] rest)
        {
            var m = new Dictionary<string, object> { { "jenis", kind } };
            for (int i = 0; i < rest.Length; i += 2) m[(string)rest[i]] = rest[i + 1];
            return m;
        }

        // ------------------------------------------------------------ to the pane

        void SettingsChanged(string changed, bool added)
        {
            if (!ready) return;
            if (changed == null) post(M("setelan", "isi", settings.Shown()));
            else post(M("kataBerubah", "kata", changed, "ada", added));
        }

        /// <summary>From the ribbon.  Waits until the pane listens.</summary>
        public void Command(string name)
        {
            if (ready) post(M("perintah", "perintah", name));
            else commands.Enqueue(name);
        }

        /// <summary>The page is loaded again or its process has ended.</summary>
        public void Lost() { ready = false; Forget(); }

        void Hello()
        {
            run++;
            Forget();
            ready = true;
            post(M("setelan", "isi", settings.Shown()));
            var words = settings.Words.ToList();
            int parts = Math.Max(1, (words.Count + 999) / 1000);
            for (int i = 0; i < parts; i++) post(M("kamus", "bagian", i + 1, "dari", parts, "kata", words.Skip(i * 1000).Take(1000).ToList()));
            post(M("keadaan", "keadaan", State(), "berubah", 0));
            while (commands.Count > 0) Command(commands.Dequeue());
        }

        // ------------------------------------------------------------ from the pane

        static int Int(Dictionary<string, object> q, string key)
        {
            object v;
            if (!q.TryGetValue(key, out v) || !(v is int)) throw new Tolak("tidak-sah");
            return (int)v;
        }

        static string Str(Dictionary<string, object> q, string key, int most)
        {
            object v;
            q.TryGetValue(key, out v);
            var s = v as string;
            if (s == null) throw new Tolak("tidak-sah");
            if (s.Length > most) throw new Tolak(key == "baru" ? "terlalu-panjang" : "tidak-sah");
            return s;
        }

        public void Receive(string message)
        {
            Dictionary<string, object> q;
            object kind, number;
            if (message == null || message.Length > Largest) return;
            try { q = json.Deserialize<Dictionary<string, object>>(message); }
            catch (Exception e) when (e is ArgumentException || e is InvalidOperationException) { return; }
            if (q == null || !q.TryGetValue("jenis", out kind) || !(kind is string)) return;
            if ((string)kind == "siap") { Hello(); return; }
            if (!ready) return;
            if ((string)kind == "batal") { if (q.TryGetValue("run", out number) && Equals(number, run) && reading != null) cancelled = true; return; }
            if (!q.TryGetValue("permintaan", out number) || !(number is int)) return;
            string answer = null;
            try
            {
                if ((string)kind == "periksa") { Start((int)number); return; }
                Do((string)kind, q);
            }
            catch (Tolak e) { answer = e.Message; }
            catch (Exception e) { answer = Waiting(e) ? "sibuk" : "gagal"; Failed((string)kind, e); }
            var a = M("jawab", "permintaan", number, "berhasil", answer == null);
            if (answer != null) a["alasan"] = answer;
            post(a);
        }

        /// <summary>For the log: what failed, without a word of the document.</summary>
        public Action<string> Log = _ => { };
        void Failed(string what, Exception e) { Log(what + ": " + e.GetType().Name + " 0x" + Marshal.GetHRForException(e).ToString("X8")); }

        void Do(string kind, Dictionary<string, object> q)
        {
            switch (kind)
            {
                case "keWord": window.Activate(); return;
                case "pilih": { var p = Find(q); text.Select(Same(p, q), Int(q, "awal"), Int(q, "akhir"), window); return; }
                case "ganti": Change(q); return;
                case "bacaUlang": { var p = Find(q); Changed(p, text.Refresh(p)); return; }
                case "tandaiInggris":
                    {
                        string variety = Str(q, "ragam", 2), scope = Str(q, "lingkup", 10);
                        if (variety != "us" && variety != "gb" || scope != "pilihan" && scope != "semua") throw new Tolak("tidak-sah");
                        Writable();
                        new Naskah(window.Document).MarkEnglish(variety, scope == "semua", word);
                        return;
                    }
                case "tambahKata": settings.AddWord(Str(q, "kata", 60)); return;
                case "hapusKata": settings.RemoveWord(Str(q, "kata", 60)); return;
                case "abaikanAturan": settings.Ignore(Str(q, "aturan", 60), true); return;
                case "pulihkanAturan": settings.Ignore(Str(q, "aturan", 60), false); return;
                case "ubahSetelan": settings.Set(Str(q, "kunci", 20), Str(q, "nilai", 60)); return;
                default: throw new Tolak("tidak-sah");
            }
        }

        Paragraf Find(Dictionary<string, object> q)
        {
            Paragraf p;
            if (Int(q, "run") != run || text == null) throw new Tolak("run-lama");
            if (!paragraphs.TryGetValue(Int(q, "id"), out p)) throw new Tolak("berubah");
            return p;
        }

        /// <summary>The paragraph as the pane knows it, or a refusal with the new text sent ahead.</summary>
        Paragraf Same(Paragraf p, Dictionary<string, object> q)
        {
            bool there = text.Refresh(p);
            if (there && p.Skip == null && p.Hash == Str(q, "hash", 40)) return p;
            Changed(p, there);
            throw new Tolak("berubah");
        }

        void Changed(Paragraf p, bool there)
        {
            if (!there) paragraphs.Remove(p.Id);
            if (!there || p.Skip != null) post(M("berubah", "run", run, "id", p.Id, "hilang", !there, "dilewati", there ? p.Skip : null));
            else post(M("berubah", "run", run, "id", p.Id, "hash", p.Hash, "teks", p.Text));
        }

        static long Now { get { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; } }

        void Change(Dictionary<string, object> q)
        {
            var p = Find(q);
            int a = Int(q, "awal"), b = Int(q, "akhir");
            string old = Str(q, "lama", Largest), now = Str(q, "baru", 300);
            object sent;
            if (now.Any(c => char.IsControl(c) || c == '\ufffc') || !q.TryGetValue("waktu", out sent) || !(sent is long || sent is int || sent is decimal || sent is double)) throw new Tolak("tidak-sah");
            Writable();
            Same(p, q);
            if (Math.Abs(Now - Convert.ToDouble(sent, CultureInfo.InvariantCulture)) > 10000) throw new Tolak("terlambat");      // the author may have gone on in the meantime
            string hash = p.Hash;
            try { text.Replace(p, a, b, old, now, word); }
            finally { if (p.Hash != hash) Changed(p, true); }
        }

        // ------------------------------------------------------------ the state of the document

        static bool Waiting(Exception e) { int n = e is COMException ? ((COMException)e).ErrorCode : 0; return n == unchecked((int)0x80010001) || n == unchecked((int)0x8001010A) || n == unchecked((int)0x800A11FD); }

        string State()
        {
            try
            {
                dynamic doc = window.Document;
                return doc == null ? "tanpa-dokumen" : (int)doc.ProtectionType != -1 || (bool)doc.Final ? "hanya-baca" : "";
            }
            catch (Exception e) { return Waiting(e) ? "sibuk" : Protected() ? "terproteksi" : "tanpa-dokumen"; }
        }

        bool Protected()
        {
            try { return (int)word.ProtectedViewWindows.Count > 0; }
            catch (Exception) { return false; }
        }

        void Writable()
        {
            string s = State();
            if (s != "") throw new Tolak(s);
        }

        // ------------------------------------------------------------ reading, in slices

        void Start(int request)
        {
            string state = State();
            if (state != "" && state != "hanya-baca") throw new Tolak(state);
            var t = new Naskah(window.Document);
            t.Look();
            int count = t.Count;
            string variety = settings.Variety != "" ? settings.Variety : Sample(t);
            Forget();
            text = t;
            run++;
            next = 0;
            cancelled = false;
            read = count;
            post(M("mulai", "permintaan", request, "run", run, "jumlah", count, "ragam", variety, "keadaan", state));
            reading = Paragraphs();
        }

        /// <summary>The spelling of most of the first paragraphs.</summary>
        static string Sample(Naskah t)
        {
            int us = 0, gb = 0, seen = 0;
            foreach (dynamic s in t.Stories())
            {
                int id = (int)s.LanguageID;        // the same everywhere: one question is enough
                if (id != 9999999) { if (Naskah.Variety(id) == "gb") gb += 200; else if (Naskah.Variety(id) == "us") us += 200; break; }
                for (dynamic p = s.Paragraphs.First; p != null && seen < 200; p = p.Next(1), seen++)
                {
                    string v = Naskah.VarietyOf(p.Range);
                    if (v == "gb") gb++; else if (v == "us") us++;
                }
                break;
            }
            return gb > us ? "gb" : "us";
        }

        IEnumerator<bool> Paragraphs()
        {
            var skipped = new Dictionary<string, int>();
            var varieties = new Dictionary<string, int>();
            int done = 0, before = 0, story = 0;
            Action<string, int> skip = (why, n) => { int m; skipped.TryGetValue(why, out m); if (n > 0) skipped[why] = m + n; };
            bool tables = (int)window.Document.Tables.Count > 0;
            foreach (bool _ in text.LookWide())
            {
                yield return true;
                if (cancelled) { post(M("selesai", "run", run, "lengkap", false, "dibaca", 0, "ragam", "", "dilewati", skipped)); yield break; }
            }
            foreach (dynamic s in text.Stories())
            {
                for (dynamic w = s.Paragraphs.First; w != null; w = w.Next(1))
                {
                    var p = new Paragraf { Id = ++next, Before = before, Range = w.Range };
                    text.Read(p);
                    done++;
                    if (p.Skip != null) skip(p.Skip, 1);
                    else if (p.Text.Trim('\ufffc', ' ', '\n', '\t', '\u00a0').Length > 0)
                    {
                        p.Kind = story > 0 ? "catatan" : tables && (bool)p.Range.Information(12) ? "tabel" : "isi";
                        p.Variety = Naskah.VarietyOf(p.Range);
                        int n;
                        varieties.TryGetValue(p.Variety, out n);
                        varieties[p.Variety] = n + 1;
                        paragraphs[p.Id] = p;
                        before = p.Id;
                        post(M("paragraf", "run", run, "id", p.Id, "sebelum", p.Before, "hash", p.Hash, "teks", p.Text, "macam", p.Kind, "ragam", p.Variety, "ke", done));
                    }
                    yield return true;
                    if (cancelled) { post(M("selesai", "run", run, "lengkap", false, "dibaca", done, "ragam", "", "dilewati", skipped)); yield break; }
                }
                story++;
            }
            skip("kotak", (int)window.Document.Shapes.Count);
            string most = varieties.Where(v => v.Key != "").OrderByDescending(v => v.Value).Select(v => v.Key).FirstOrDefault() ?? "";
            int other;
            varieties.TryGetValue("", out other);
            read = text.Count;
            post(M("selesai", "run", run, "lengkap", true, "dibaca", done, "ragam", most, "bukanInggris", other, "dilewati", skipped));
        }

        /// <summary>The pane has the focus: how much has changed since the check?</summary>
        public void Look()
        {
            if (!ready || Busy) return;
            if (text == null) { post(M("keadaan", "keadaan", State(), "berubah", 0)); return; }
            counting = Differences();
        }

        IEnumerator<bool> Differences()
        {
            string state = State();
            if (state != "" && state != "hanya-baca") { post(M("keadaan", "keadaan", state, "berubah", 0)); yield break; }
            int changed = Math.Max(0, text.Count - read);
            text.Look();
            foreach (var p in paragraphs.Values.ToList())
            {
                // Read into another record: the pane still holds the old text.
                var now = new Paragraf { Range = p.Range };
                if ((int)p.Range.Start >= (int)p.Range.End) changed++;
                else { text.Read(now); if (now.Hash != p.Hash) changed++; }
                yield return true;
            }
            post(M("keadaan", "keadaan", state, "berubah", changed));
        }

        /// <summary>From a timer: at most 40 milliseconds of work, then Word goes on.</summary>
        public void Tick()
        {
            var clock = Stopwatch.StartNew();
            try
            {
                while (Busy && clock.ElapsedMilliseconds < Slice)
                {
                    if (reading != null) { if (!reading.MoveNext()) reading = null; }
                    else if (!counting.MoveNext()) counting = null;
                }
            }
            catch (Exception e)
            {
                // Word shows a dialog, or the document was closed: the pane offers to try again.  Not every error of Word
                // arrives as a COMException, and none may leave the timer.
                Failed("reading", e);
                bool was = reading != null;
                reading = counting = null;
                if (was) post(M("selesai", "run", run, "lengkap", false, "dibaca", 0, "ragam", "", "alasan", Waiting(e) ? "sibuk" : State() == "" ? "gagal" : State(), "dilewati", new Dictionary<string, int>()));
            }
        }
    }
}
