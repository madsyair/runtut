// Reads the paragraphs of a Word document as plain text with the place of every character, and replaces letters in them.
// Everything of Word is called by name (dynamic), so no version of the Office libraries is needed and the tests can stand in for Word.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

namespace Runtut
{
    /// <summary>The document says no; Message is a code for which the pane has a text (word/panel/teks.js).</summary>
    public class Tolak : Exception { public Tolak(string code) : base(code) { } }

    /// <summary>One paragraph as it was read last.</summary>
    public class Paragraf
    {
        public int Id, Before;
        public dynamic Range;              // moves along when the author edits the document
        public string Text = "", Hash = "", Kind = "isi", Variety = "";
        public string Skip;                // why it is not checked
        public int[] From, To;             // per character of Text, relative to the start of the paragraph
        public byte[] Lock;                // 0 free, 1 a field, an equation or a picture, 2 a locked content control
        public Dictionary<int, string> Gaps = new Dictionary<int, string>();        // before this character something is left out
        public List<int[]> Edges = new List<int[]>();                               // tracked insertions
    }

    public class Naskah
    {
        const int LongText = 10000, ManyRevisions = 200, ManyPieces = 300, ManyWide = 50, Room = 400000;
        const int DeletedText = 2, Inserted = 1, MovedFrom = 14, MovedTo = 15;
        readonly dynamic doc;
        bool fields, revisions, controls, equations, pictures;
        readonly List<dynamic> wide = new List<dynamic>();        // the results of fields that run over many paragraphs

        public Naskah(dynamic doc) { this.doc = doc; }

        /// <summary>Which kinds of special contents occur at all: asked once, so that plain paragraphs cost few calls.</summary>
        public void Look()
        {
            foreach (dynamic s in Stories())
            {
                fields |= (int)s.Fields.Count > 0;
                revisions |= (int)s.Revisions.Count > 0;
                controls |= (int)s.ContentControls.Count > 0;
                equations |= (int)s.OMaths.Count > 0;
                pictures |= (int)s.InlineShapes.Count > 0;
            }
        }

        /// <summary>A table of contents, an index or a list of references is one field over many paragraphs; Word writes it anew,
        /// so what is changed inside would be lost.  Step by step: a document can hold thousands of fields.</summary>
        public IEnumerable<bool> LookWide()
        {
            wide.Clear();
            if (!fields) yield break;
            foreach (dynamic s in Stories())
                foreach (dynamic f in s.Fields)
                {
                    yield return true;
                    if (wide.Count >= ManyWide) yield break;        // each is asked for at every paragraph
                    int type = (int)f.Type;
                    if (type == 13 || type == 8 || type == 73 || type == 97 || type == 81 && IsBibliography(((string)f.Code.Text) ?? "")) { dynamic r = ResultOf(f); if (r != null && (int)r.Paragraphs.Count > 1) wide.Add(r); }
                }
        }

        static bool IsBibliography(string code) { return code.IndexOf("BIBL", StringComparison.Ordinal) >= 0 || code.IndexOf("EN.REFLIST", StringComparison.Ordinal) >= 0; }

        /// <summary>null for a field without a result, such as an index entry.</summary>
        static dynamic ResultOf(dynamic field)
        {
            try { return field.Result; }
            catch (Exception e) when (e is COMException || e is ArgumentException || e is NotImplementedException) { return null; }
        }

        void LookAgain() { fields = revisions = controls = equations = pictures = false; Look(); }

        /// <summary>The text itself, the footnotes and the endnotes.</summary>
        public IEnumerable<dynamic> Stories()
        {
            yield return doc.Content;
            if ((int)doc.Footnotes.Count > 0) yield return doc.StoryRanges.Item(2);
            if ((int)doc.Endnotes.Count > 0) yield return doc.StoryRanges.Item(3);
        }

        public int Count
        {
            get
            {
                int n = 0;
                foreach (dynamic s in Stories()) n += (int)s.Paragraphs.Count;
                return n;
            }
        }

        static dynamic At(dynamic range, int from, int to)
        {
            dynamic r = range.Duplicate;
            r.SetRange(from, to);
            r.TextRetrievalMode.IncludeFieldCodes = false;
            r.TextRetrievalMode.IncludeHiddenText = false;
            return r;
        }

        static string TextOf(dynamic range) { return (string)range.Text ?? ""; }

        // ------------------------------------------------------------ language

        public static string Variety(int id) { return id == 1033 ? "us" : (id & 0x3ff) == 9 && id != 9999999 ? "gb" : ""; }

        /// <summary>Of the language that Word checks this paragraph in; of a mixed one what most of a few samples have.</summary>
        public static string VarietyOf(dynamic range)
        {
            int id = (int)range.LanguageID;
            if (id != 9999999) return Variety(id);
            int a = (int)range.Start, b = (int)range.End - 1;
            var votes = new Dictionary<string, int>();
            string best = "";
            for (int i = 0; i < 5; i++)
            {
                int p = a + (int)((long)(b - a) * i / 5);
                string v = Variety((int)At(range, p, Math.Min(p + 1, b)).LanguageID);
                int n;
                votes.TryGetValue(v, out n);
                votes[v] = n + 1;
                if (best == "" || votes[v] > votes[best]) best = v;
            }
            return best;
        }

        // ------------------------------------------------------------ reading

        const int Free = 0, Out = -1, OutRevision = -2;      // else: number of a special piece + 1

        class Piece { public int A, B; public string Text; public byte Lock = 1; }

        /// <summary>Fills in the text and the map; Skip tells why it could not.</summary>
        public void Read(Paragraf p)
        {
            dynamic r = p.Range;
            int start = (int)r.Start, end = (int)r.End;
            p.Text = p.Hash = "";
            p.Skip = null;
            p.Gaps.Clear();
            p.Edges.Clear();
            if (end > start) end--;        // the mark at its end; in a table that of the cell
            int size = end - start;
            if (size > Room) { p.Skip = "panjang"; p.From = p.To = new int[0]; p.Lock = new byte[0]; return; }
            int[] kind = new int[size];
            byte[] locked = new byte[size];
            var pieces = new List<Piece>();
            Action<int, int, int> paint = (a, b, what) => { for (int i = Math.Max(a, start); i < Math.Min(b, end); i++) kind[i - start] = what; };
            Action<int, int, string> piece = (a, b, text) =>
            {
                a = Math.Max(a, start);
                b = Math.Min(b, end);
                if (a >= b) return;
                pieces.Add(new Piece { A = a - start, B = b - start, Text = text });
                paint(a, b, pieces.Count);
            };

            if (equations && (int)r.OMaths.Count > ManyPieces || pictures && (int)r.InlineShapes.Count > ManyPieces || controls && (int)r.ContentControls.Count > ManyPieces || fields && (int)r.Fields.Count > ManyPieces) { p.Skip = "rumit"; p.From = p.To = new int[0]; p.Lock = new byte[0]; return; }
            foreach (dynamic w in wide)
            {
                int from = Math.Max((int)w.Start, start), to = Math.Min((int)w.End, end);
                if (to > from && (int)w.StoryType == (int)r.StoryType) for (int i = from; i < to; i++) locked[i - start] = 1;
            }
            if (equations && (int)r.OMaths.Count > 0) foreach (dynamic o in r.OMaths) piece((int)o.Range.Start, (int)o.Range.End, "\ufffc");
            if (pictures && (int)r.InlineShapes.Count > 0) foreach (dynamic s in r.InlineShapes) piece((int)s.Range.Start, (int)s.Range.End, "\ufffc");
            if (controls && (int)r.ContentControls.Count > 0)
                foreach (dynamic c in r.ContentControls)
                {
                    int a = (int)c.Range.Start, b = (int)c.Range.End, type = (int)c.Type;
                    if (type != 0 && type != 1 && type != 9) { piece(a, b, "\ufffc"); continue; }      // a date, a list, a tick box, a picture
                    byte how = (bool)c.LockContents ? (byte)2 : ((string)c.Tag ?? "").StartsWith("MENDELEY", StringComparison.OrdinalIgnoreCase) ? (byte)1 : (byte)0;
                    if (how != 0) for (int i = Math.Max(a, start); i < Math.Min(b, end); i++) locked[i - start] = Math.Max(how, locked[i - start]);
                }
            if (fields && (int)r.Fields.Count > 0)
            {
                int last = -1;
                foreach (dynamic f in r.Fields)
                {
                    int a = (int)f.Code.Start - 1, b;
                    if (a < last) continue;        // inside another field
                    string text = "";
                    dynamic result = ResultOf(f);
                    if (result == null) b = (int)f.Code.End + 1;
                    else
                    {
                        int from = Math.Max((int)result.Start, start), to = Math.Min((int)result.End, end);
                        b = (int)result.End + 1;
                        if (to > from) text = TextOf(At(r, from, to));
                    }
                    last = b;
                    piece(a, b, text);
                }
            }
            if (revisions && (int)r.Revisions.Count > 0)
            {
                if ((int)r.Revisions.Count > ManyRevisions) { p.Skip = "revisi"; p.From = p.To = new int[0]; p.Lock = new byte[0]; return; }
                foreach (dynamic v in r.Revisions)
                {
                    int type = (int)v.Type;
                    if (type == DeletedText || type == MovedFrom) paint((int)v.Range.Start, (int)v.Range.End, OutRevision);
                    else if (type == Inserted || type == MovedTo) p.Edges.Add(new[] { (int)v.Range.Start - start, (int)v.Range.End - start });
                }
            }

            var s1 = new StringBuilder();
            var from1 = new List<int>();
            var to1 = new List<int>();
            var lock1 = new List<byte>();
            string gap = null;
            int calls = 0;
            Action<char, int, int, byte> put = (c, a, b, l) =>
            {
                if (gap != null) { p.Gaps[s1.Length] = gap; gap = null; }
                s1.Append(c);
                from1.Add(a);
                to1.Add(b);
                lock1.Add(l);
            };
            // Word gives fewer letters than places where something is hidden or has no text, such as the border of a content
            // control: the stretch is halved until each letter has its place.
            Action<int, int> plain = null;
            plain = (a, b) =>
            {
                if (a >= b) return;
                if (++calls > 600) { p.Skip = "rumit"; return; }
                string t = TextOf(At(r, start + a, start + b));
                if (t.Length == 0) { if (gap == null) gap = "field"; return; }
                if (t.Length != b - a)
                {
                    if (b - a == 1) { put('\ufffc', a, b, 1); return; }
                    int m = (a + b) / 2;
                    plain(a, m);
                    if (p.Skip == null) plain(m, b);
                    return;
                }
                for (int i = 0; i < t.Length; i++)
                {
                    char c = t[i];
                    if (c == '\v' || c == '\r' || c == '\f') c = '\n';
                    else if (c == '\u001e') c = '\u2011';
                    else if (c == '\u001f') c = '\u00ad';
                    else if (c < ' ' && c != '\t' && c != '\n') { if (gap == null) gap = "field"; continue; }      // marks of notes and comments
                    put(c, a + i, a + i + 1, locked[a + i]);
                }
            };
            for (int i = 0; i < size && p.Skip == null;)
            {
                int k = kind[i], j = i + 1;
                while (j < size && kind[j] == k) j++;
                if (k == Free) plain(i, j);
                else if (k < 0) gap = k == OutRevision ? "revisi" : gap ?? "field";
                else
                {
                    var q = pieces[k - 1];
                    if (i == q.A || i == 0)
                    {
                        if (q.Text.Length == 0 && gap == null) gap = "field";
                        foreach (char c in q.Text.Length > 2000 ? "\ufffc" : q.Text) put(c < ' ' ? ' ' : c, q.A, q.B, 1);
                    }
                }
                if (s1.Length > LongText) p.Skip = "panjang";
                i = j;
            }
            if (gap != null) p.Gaps[s1.Length] = gap;
            if (p.Skip != null) { p.From = p.To = new int[0]; p.Lock = new byte[0]; return; }
            p.Text = s1.ToString();
            p.From = from1.ToArray();
            p.To = to1.ToArray();
            p.Lock = lock1.ToArray();
            p.Hash = Sum(p.Text);
        }

        public static string Sum(string text)
        {
            using (var h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(Encoding.Unicode.GetBytes(text)), 0, 10).Replace("-", "");
        }

        /// <summary>False when the paragraph is gone.  One that was split keeps its first part.</summary>
        public bool Refresh(Paragraf p)
        {
            LookAgain();
            dynamic r = p.Range;
            if ((int)r.Start >= (int)r.End) return false;
            if ((int)r.Paragraphs.Count > 1) p.Range = r.Paragraphs.First.Range;
            else
            {
                dynamic whole = r.Paragraphs.First.Range;        // joined with the next one, or typed on after the mark
                if ((int)whole.Start != (int)r.Start || (int)whole.End != (int)r.End) p.Range = whole;
            }
            Read(p);
            return true;
        }

        // ------------------------------------------------------------ showing and changing

        public void Select(Paragraf p, int a, int b, dynamic window)
        {
            if (a < 0 || b < a || b > p.Text.Length) throw new Tolak("berubah");
            int start = (int)p.Range.Start, end = p.Text.Length == 0 ? 0 : a < p.Text.Length ? p.From[a] : p.To[a - 1];
            dynamic r = At(p.Range, start + end, start + (b > a ? p.To[b - 1] : end));
            r.Select();
            window.ScrollIntoView(r);
        }

        /// <summary>Changes the letters that differ, in one step for Undo.  Afterwards the paragraph is read again: the
        /// result counts, not the absence of an error.</summary>
        public void Replace(Paragraf p, int a, int b, string old, string now, dynamic word)
        {
            if (a < 0 || b < a || b > p.Text.Length || p.Text.Substring(a, b - a) != old) throw new Tolak("berubah");
            string wanted = p.Text.Substring(0, a) + now + p.Text.Substring(b);
            int before = 0, after = 0;
            while (before < old.Length && before < now.Length && old[before] == now[before]) before++;
            while (after < old.Length - before && after < now.Length - before && old[old.Length - 1 - after] == now[now.Length - 1 - after]) after++;
            if (before > 0 && char.IsHighSurrogate(old[before - 1])) before--;
            if (after > 0 && char.IsLowSurrogate(old[old.Length - after])) after--;
            a += before;
            b -= after;
            now = now.Substring(before, now.Length - before - after);
            if (a == b && now == "") return;
            for (int i = a; i < b; i++)
            {
                if (p.Lock[i] != 0) throw new Tolak(p.Lock[i] == 2 ? "terkunci" : "field");
                if (i > a && p.Gaps.ContainsKey(i)) throw new Tolak(p.Gaps[i]);
            }
            foreach (var e in p.Edges)
                if (b > a && (e[0] > p.From[a] && e[0] < p.To[b - 1] || e[1] > p.From[a] && e[1] < p.To[b - 1])) throw new Tolak("revisi");
            int start = (int)p.Range.Start;
            dynamic range;
            int side = 0;
            if (b > a) range = At(p.Range, start + p.From[a], start + p.To[b - 1]);
            else if (a > 0 && p.Lock[a - 1] == 0) { range = At(p.Range, start + p.From[a - 1], start + p.To[a - 1]); side = 1; }      // like the letter before it
            else if (a < p.Text.Length && p.Lock[a] == 0) { range = At(p.Range, start + p.From[a], start + p.To[a]); side = -1; }
            else throw new Tolak(a > 0 && p.Lock[a - 1] == 2 ? "terkunci" : "field");
            string hash = p.Hash;
            dynamic record = word.UndoRecord, options = word.Options;
            bool smart = (bool)options.SmartCutPaste;
            record.StartCustomRecord("Runtut");
            try
            {
                if (smart) options.SmartCutPaste = false;        // else Word also takes the space beside what is deleted
                if (side > 0) range.InsertAfter(now);
                else if (side < 0) range.InsertBefore(now);
                else range.Text = now;
            }
            catch (Exception e) when (e is COMException || e is UnauthorizedAccessException || e is ArgumentException || e is NotImplementedException) { }      // what the paragraph holds now decides
            finally
            {
                try { if (smart) options.SmartCutPaste = true; }
                catch (Exception) { }        // the change itself is done
                finally { record.EndCustomRecord(); }
            }
            if (!Refresh(p)) throw new Tolak("berubah");
            if (p.Text == wanted) return;
            throw new Tolak(p.Hash == hash ? "gagal" : "berubah");
        }

        /// <summary>Marks the selection or the whole document as English, for Word's own checker too.</summary>
        public void MarkEnglish(string variety, bool all, dynamic word)
        {
            int id = variety == "gb" ? 2057 : 1033;
            dynamic record = word.UndoRecord;
            record.StartCustomRecord("Runtut");
            try
            {
                if (!all) { word.Selection.Range.LanguageID = id; return; }
                foreach (dynamic s in Stories()) s.LanguageID = id;
            }
            finally { record.EndCustomRecord(); }
        }
    }
}
