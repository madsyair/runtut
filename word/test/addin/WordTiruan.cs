// As much of Word's object model as Naskah.cs and Jembatan.cs use, on a list of characters.  Written from Microsoft's
// documentation, not from a real Word: what it proves is the logic of the add-in, not how Word behaves.
// Markup: [f:CODE|result] field, [d:deleted] [i:inserted] tracked, [h:hidden], [n] footnote mark, [m:x+1] equation, [p] picture,
// [c:TAG:lock|text] content control, [e:...] list control.  ¶ ends a paragraph.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;

public class Cell { public char C; public bool Hidden, Silent; public int Lang = 1033; }
public class Mark { public string Kind, Tag; public int A, B, R; public bool Lock; }
public class Fmt { public bool IncludeFieldCodes = true, IncludeHiddenText = true; }
public class Few<T> : IEnumerable { public List<T> L; public int Count { get { return L.Count; } } public T First { get { return L[0]; } } public IEnumerator GetEnumerator() { return L.GetEnumerator(); } }
public class FField { public int Type; public Func<FRange> At; public FRange Code { get { return At(); } } public Func<FRange> Get; public FRange Result { get { return Get(); } } }
public class FHas { public FRange Range; }
public class FRev { public int Type; public FRange Range; }
public class FCtl { public FRange Range; public int Type; public bool LockContents; public string Tag; }
public class FPara
{
    public FDoc D; public int A, B;
    public FRange Range { get { return new FRange(D, A, B); } }
    public FPara Next(int n) { D.Calls++; int b = B; if (b >= D.X.Count) return null; return D.ParaAt(b); }
}
public class FRange
{
    public FDoc D; int a, b; public bool Code;
    public FRange(FDoc d, int a, int b) { D = d; this.a = a; this.b = b; d.Live.Add(new WeakReference(this)); d.Calls++; }
    public int Start { get { D.Busy(); return a; } set { a = value; } }
    public int End { get { return b; } set { b = value; } }
    public Fmt TextRetrievalMode { get; } = new Fmt();
    public FRange Duplicate { get { return new FRange(D, a, b); } }
    public void SetRange(int x, int y) { a = x; b = y; }
    public int LanguageID { get { var l = D.X.Skip(a).Take(b - a).Select(c => c.Lang).Distinct().ToList(); return l.Count == 1 ? l[0] : l.Count == 0 ? 1033 : 9999999; } set { D.Note(); for (int i = a; i < b; i++) D.X[i].Lang = value; } }
    public int StoryType { get { return 1; } }
    public bool Information(int what) { return false; }
    public string Text
    {
        get { D.Calls++; D.Busy(); return a == b ? null : new string(D.X.Skip(a).Take(b - a).Where(c => (Code || !c.Silent) && !(c.Hidden && !TextRetrievalMode.IncludeHiddenText)).Select(c => c.C).ToArray()); }
        set { D.Edit(a, b, value); }
    }
    public void InsertAfter(string t) { D.Edit(b, b, t); }
    public void InsertBefore(string t) { D.Edit(a, a, t); }
    public void Select() { D.Selected = new[] { a, b }; }
    IEnumerable<Mark> In(string k) { return D.Marks.Where(m => m.Kind == k && m.A < Math.Max(b, a + 1) && m.B > a); }
    public Few<FField> Fields { get { return new Few<FField> { L = In("f").Where(m => m.A >= a).Select(m => new FField { Type = D.All.Substring(m.A + 1, 3) == "TOC" ? 13 : D.All.Substring(m.A + 1, 5) == "ADDIN" ? 81 : 3, At = () => new FRange(D, m.A + 1, m.R) { Code = true }, Get = () => { if (m.R + 1 == m.B) throw new COMException("no result"); return new FRange(D, m.R + 1, m.B - 1); } }).ToList() }; } }
    public Few<FHas> OMaths { get { return new Few<FHas> { L = In("m").Select(m => new FHas { Range = new FRange(D, m.A, m.B) }).ToList() }; } }
    public Few<FHas> InlineShapes { get { return new Few<FHas> { L = In("p").Select(m => new FHas { Range = new FRange(D, m.A, m.B) }).ToList() }; } }
    public Few<FRev> Revisions { get { return new Few<FRev> { L = In("d").Concat(In("i")).OrderBy(m => m.A).Select(m => new FRev { Type = m.Kind == "d" ? 2 : 1, Range = new FRange(D, m.A, m.B) }).ToList() }; } }
    public Few<FCtl> ContentControls { get { return new Few<FCtl> { L = In("c").Concat(In("e")).Select(m => new FCtl { Range = new FRange(D, m.A + 1, m.B - 1), Type = m.Kind == "e" ? 4 : 1, Tag = m.Tag, LockContents = m.Lock }).ToList() }; } }
    public Few<FPara> Paragraphs { get { var l = new List<FPara>(); int p = a; do { var q = D.ParaAt(p); l.Add(q); p = q.B; } while (p < b); return new Few<FPara> { L = l }; } }
}
public class FStories { public FDoc Notes; public FRange Item(int n) { return Notes.Content; } }
public class FUndo { public FDoc D; public List<string> Steps = new List<string>(); public void StartCustomRecord(string n) { D.InRecord = true; Steps.Add(n); } public void EndCustomRecord() { D.InRecord = false; } }
public class FNone { public int Count; }
public class FDoc
{
    public List<Cell> X = new List<Cell>(); public List<Mark> Marks = new List<Mark>(); public List<WeakReference> Live = new List<WeakReference>();
    public int Calls, ProtectionType = -1, Edits; public bool Final, InRecord, Dialog, Deaf, Track; public int[] Selected; public string Loose = "";
    public FNone Tables = new FNone(), Shapes = new FNone(), Footnotes = new FNone(), Endnotes = new FNone(); public FStories StoryRanges;
    public FRange Content { get { Busy(); return new FRange(this, 0, X.Count); } }
    public Exception Odd; public void Busy() { if (Odd != null) throw Odd; if (Dialog) throw new COMException("busy", unchecked((int)0x800A11FD)); }
    public void Note() { if (!InRecord) Loose += "x"; }

    public FDoc(string s, int lang = 1033)
    {
        var open = new Stack<Mark>();
        for (int i = 0; i < s.Length; i++)
        {
            char c = s[i];
            if (c == '¶') Add('\r', lang);
            else if (c == '[' && i + 2 < s.Length && "fdihnmpce".IndexOf(s[i + 1]) >= 0 && (s[i + 2] == ':' || s[i + 2] == ']'))
            {
                string k = s[i + 1].ToString();
                var m = new Mark { Kind = k, A = X.Count };
                if (k == "n") { Add('\u0002', lang); i += 2; continue; }
                if (k == "p") { Add('/', lang); m.B = X.Count; Marks.Add(m); i += 2; continue; }
                i += 2;
                if (k == "f") { Add('\u0013', lang).Silent = true; while (s[++i] != '|') Add(s[i], lang).Silent = true; m.R = X.Count; Add('\u0014', lang).Silent = true; }
                if (k == "c" || k == "e") { int j = s.IndexOf('|', i); var t = s.Substring(i + 1, j - i - 1).Split(':'); m.Tag = t[0]; m.Lock = t.Length > 1; i = j; Add(' ', lang).Silent = true; }
                open.Push(m);
            }
            else if (c == ']' && open.Count > 0)
            {
                var m = open.Pop();
                if (m.Kind == "f" || m.Kind == "c" || m.Kind == "e") Add('\u0015', lang).Silent = true;
                m.B = X.Count;
                if (m.Kind != "h") Marks.Add(m);
            }
            else Add(c, lang).Hidden = open.Any(m => m.Kind == "h");
        }
        if (X.Count == 0 || X[X.Count - 1].C != '\r') Add('\r', lang);
    }
    Cell Add(char c, int lang) { var x = new Cell { C = c, Lang = lang }; X.Add(x); return x; }
    public FPara ParaAt(int p) { p = Math.Min(p, X.Count - 1); int a = p; while (a > 0 && X[a - 1].C != '\r') a--; int b = p; while (X[b].C != '\r') b++; return new FPara { D = this, A = a, B = b + 1 }; }

    /// <summary>With tracking on, what is replaced stays as deleted text and the new text comes after it.</summary>
    public void Edit(int a, int b, string now)
    {
        Busy(); Note(); Edits++;
        if (Deaf) return;
        now = now.Replace("¶", "\r");
        if (Track)
        {
            if (b > a) Marks.Add(new Mark { Kind = "d", A = a, B = b });
            Insert(b, now);
            if (now != "") Marks.Add(new Mark { Kind = "i", A = b, B = b + now.Length });
            return;
        }
        Insert(b, now);
        X.RemoveRange(a, b - a);
        Func<int, int> f = p => p <= a ? p : p >= b ? p - (b - a) : a;
        foreach (var m in Marks) { m.A = f(m.A); m.B = f(m.B); m.R = f(m.R); }
        foreach (var r in Alive()) r.SetRange(f(r.Start), f(r.End));
    }
    void Insert(int at, string t)
    {
        int lang = X[Math.Max(0, Math.Min(at, X.Count) - 1)].Lang;
        X.InsertRange(at, t.Select(c => new Cell { C = c, Lang = lang }));
        foreach (var m in Marks) { if (m.A >= at) m.A += t.Length; if (m.B > at) m.B += t.Length; if (m.R >= at) m.R += t.Length; }
        foreach (var r in Alive()) r.SetRange(r.Start > at || r.Start == at && r.End > at && false ? r.Start + t.Length : r.Start, r.End > at || r.End == at && r.Start < at ? r.End + t.Length : r.End);
    }
    List<FRange> Alive() { Live.RemoveAll(w => !w.IsAlive); return Live.Select(w => (FRange)w.Target).Where(r => r != null).ToList(); }
    public string All { get { return new string(X.Select(c => c.C).ToArray()); } }
}
public class FWindow { public FDoc D; public bool Closed; public int Activated, Scrolled; public FDoc Document { get { if (Closed) throw new COMException("closed", unchecked((int)0x800A1066)); return D; } } public void Activate() { Activated++; } public void ScrollIntoView(FRange r) { Scrolled++; } }
public class FOptions { bool smart = true; public int Refuse = 99; public bool SmartCutPaste { get { return smart; } set { if (--Refuse < 0) throw new COMException("no"); smart = value; } } }
public class FWord { public FOptions Options = new FOptions(); public FUndo UndoRecord; public FNone ProtectedViewWindows = new FNone(); public FHas Selection = new FHas(); }
