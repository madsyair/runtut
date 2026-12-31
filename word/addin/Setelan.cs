// The settings of the author, in one small file: %LOCALAPPDATA%\Runtut\setelan.json.  Never a word of a manuscript, except
// the words that the author adds to the dictionary.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Runtut
{
    public class Setelan
    {
        public const int MostWords = 20000, MostRules = 200;
        readonly string file;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 8 << 20 };
        public string Field = "general", Variety = "", Language = "en";
        public List<string> Rules = new List<string>();
        public SortedSet<string> Words = new SortedSet<string>(StringComparer.Ordinal);
        /// <summary>null: the settings; else one word that was added (true) or taken out.</summary>
        public event Action<string, bool> Changed;

        public Setelan(string file, string language)
        {
            this.file = file;
            Language = language == "id" ? "id" : "en";
            try
            {
                if (!File.Exists(file) || new FileInfo(file).Length > 4 << 20) return;
                var d = json.Deserialize<Dictionary<string, object>>(File.ReadAllText(file));
                object v;
                if (d.TryGetValue("bidang", out v) && Name(v as string)) Field = (string)v;
                if (d.TryGetValue("ragam", out v) && (v as string == "us" || v as string == "gb")) Variety = (string)v;
                if (d.TryGetValue("bahasaPanel", out v) && (v as string == "id" || v as string == "en")) Language = (string)v;
                if (d.TryGetValue("aturanDiabaikan", out v)) Rules = List(v).Where(Name).Distinct().Take(MostRules).ToList();
                if (d.TryGetValue("kamus", out v)) foreach (string w in List(v).Where(Word).Take(MostWords)) Words.Add(w);
            }
            catch (Exception) { }      // a file that is damaged or cannot be read: as at the first start
        }

        static IEnumerable<string> List(object v) { var l = v as IEnumerable; return l == null || v is string ? Enumerable.Empty<string>() : l.OfType<string>(); }
        public static bool Name(string s) { return s != null && Regex.IsMatch(s, @"\A[A-Za-z0-9_-]{1,60}\z"); }
        public static bool Word(string s) { return s != null && s.Length >= 2 && s.Length <= 60 && s.All(c => c >= ' ' && !char.IsControl(c)) && s.Trim() == s; }

        public Dictionary<string, object> Shown() { return new Dictionary<string, object> { { "bidang", Field }, { "ragam", Variety }, { "bahasaPanel", Language }, { "aturanDiabaikan", Rules }, { "versi", 1 } }; }

        public void AddWord(string w)
        {
            if (!Word(w)) throw new Tolak("tidak-sah");
            if (Words.Contains(w)) return;
            if (Words.Count >= MostWords) throw new Tolak("kamus-penuh");
            Keep(() => Words.Add(w), () => Words.Remove(w), w, true);
        }

        public void RemoveWord(string w)
        {
            if (w == null || !Words.Contains(w)) return;
            Keep(() => Words.Remove(w), () => Words.Add(w), w, false);
        }

        public void Ignore(string rule, bool ignore)
        {
            if (!Name(rule)) throw new Tolak("tidak-sah");
            var before = Rules;
            var now = Rules.Where(r => r != rule).ToList();
            if (ignore) now.Add(rule);
            if (now.Count > MostRules) throw new Tolak("tidak-sah");
            Keep(() => Rules = now, () => Rules = before, null, false);
        }

        public void Set(string key, string value)
        {
            string f = Field, v = Variety, l = Language;
            if (key == "bidang" && Name(value)) Keep(() => Field = value, () => Field = f, null, false);
            else if (key == "ragam" && (value == "" || value == "us" || value == "gb")) Keep(() => Variety = value, () => Variety = v, null, false);
            else if (key == "bahasaPanel" && (value == "id" || value == "en")) Keep(() => Language = value, () => Language = l, null, false);
            else throw new Tolak("tidak-sah");
        }

        /// <summary>Written beside the old file and then put in its place, so that a crash leaves one of the two whole.</summary>
        void Keep(Action change, Action back, string word, bool added)
        {
            change();
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                var all = Shown();
                all["kamus"] = Words.ToList();
                string next = file + ".baru";
                File.WriteAllText(next, json.Serialize(all));
                if (File.Exists(file)) File.Replace(next, file, null);
                else File.Move(next, file);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { back(); throw new Tolak("tidak-tersimpan"); }
            if (Changed != null) Changed(word, added);
        }
    }
}
