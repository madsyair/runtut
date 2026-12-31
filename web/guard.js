// Compares a passage with its rewrite and names what may have changed in meaning.
// Numbers, formulas and names must stay in the same order; the other groups must hold the same words.
const HIDDEN = /[^\P{C}\t\n\r]|\p{Default_Ignorable_Code_Point}|[\u2800\ufffc\ufff9-\ufffb]/gu;
const UNIT = '(?:\\s?(?:%|(?:[kmµμn]?g|[kcmµμn]?m|m?[lL]|mmol|m?s|h|Hz|°C|years?|days?|weeks?|months?|tahun|hari|minggu|bulan|persen|juta|ribu|miliar|triliun|rupiah)(?![\\p{L}])))?';
const GROUPS = [
  ['negation', /(?<!\p{L})(?:not?|never|neither|nor|none|without|cannot|\p{L}*n['’]t|(?:non|in)-?significant(?:ly)?|tidak|tak|bukan|tanpa|belum|jangan|nonsignifikan)(?!\p{L})/giu, false],
  ['number', new RegExp(`(?<![\\p{L}\\d.])[-−–]?\\d+(?:[.,]\\d+)*${UNIT}|\\^\\{?[-−]?\\w+\\}?|(?<!\\p{L})(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|hundred|thousand|million|billion|half|twice|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|separuh|setengah)(?!\\p{L})`, 'giu'), true],
  ['formula', /\\[a-zA-Z]+|\$[^$]+\$|[{}_^&]|(?<=\{)\w(?=\})|\[[\d,;–\s-]+\]|\[@[^\]]+\]|\[MATH\]|[<>≤≥=±+×α-ωΑ-Ω]/gu, true],
  ['name', /(?<![\p{L}'’-])\p{Lu}[\p{L}'’-]{1,40}(?=(?:,? (?:&|and|dan) \p{Lu}[\p{L}'’-]{1,40}| et al\.?| dkk\.?)?,? \(?(?:19|20)\d\d)|(?<=(?:&|and|dan) )\p{Lu}[\p{L}'’-]+(?=,? \(?(?:19|20)\d\d)|(?<!\p{L})\p{Lu}{2,}s?(?!\p{L})/gu, true],
  ['direction', /(?<!\p{L})(?:increas|decreas|reduc|rise|rose|fell|declin|improv|worsen|higher|lower|more(?!\p{L})|less(?!\p{L})|positiv|negativ|meningkat|menurun|peningkatan|penurunan|naik|turun|lebih|kurang|positif|negatif)\p{L}*/giu, false],
  ['group', /(?<!\p{L})(?:control|treatment|treated|untreated|intervention|placebo|before|after|males?|females?|men|women|urban|rural|former|latter|kontrol|perlakuan|sebelum|sesudah|setelah|laki-laki|perempuan|perkotaan|perdesaan)(?!\p{L})/giu, true],
  ['certainty', /(?<!\p{L})(?:may|might|could|can|suggest|appear|seem|likely|unlikely|probabl|possibl|prov|confirm|demonstrat|always|caus|mungkin|dapat|bisa|cenderung|diduga|agaknya|tampaknya|membuktikan|terbukti|selalu|pasti|menyebabkan|disebabkan)\p{L}*/giu, false],
  ['link', /(?:https?:\/\/|www\.|10\.\d{4,}\/)\S+|<[a-z/][^>]*>|(?<![^\s@]{64})[^\s@]{1,64}@[^\s@]{1,190}/gi, true],
];
const norm = x => { x = x.toLowerCase().replace(/[−–]/g, '-').replace(/\s/g, ''); return /n['’]t$|^cannot$|^no$/.test(x) ? 'not' : /^(rose|rise|rises|rising|increas)/.test(x) ? 'increase' : /^(caus)/.test(x) ? 'cause' : /^(prov(?!id))/.test(x) ? 'prove' : /^(suggest|appear|seem|confirm|demonstrat|reduc|decreas|declin|improv)/.test(x) ? RegExp.lastMatch : x; };
const take = (s, re) => [...s.matchAll(re)].map(m => m[0]).filter(x => !/^provid/i.test(x));
export const clean = (rev, src) => { const own = new Set(src.match(HIDDEN) || []); return rev.replace(HIDDEN, c => own.has(c) ? c : ''); };
export function compare(a, b) {                          // -> [{ kind, minus: [...], plus: [...] }]
  const out = [];
  for (const [kind, re, ordered] of GROUPS) {
    const A = take(a, re), B = take(b, re), x = A.map(norm), y = B.map(norm); if (!ordered) { x.sort(); y.sort(); }
    if (x.join('\n') === y.join('\n')) continue;
    const minus = [], plus = [...B]; for (const w of A) { const k = plus.findIndex(v => norm(v) === norm(w)); k < 0 ? minus.push(w) : plus.splice(k, 1); }
    out.push({ kind, minus, plus });
  }
  const lines = s => s.split('\n').filter(l => l.trim()).length, end = s => (s.match(/[.!?](?=\s|$)/g) || []).length;
  if (lines(a) !== lines(b)) out.push({ kind: 'paragraphs', minus: [], plus: [] });
  if (b.length > a.length * 1.4 + 20 || end(b) > end(a) + 2) out.push({ kind: 'longer', minus: [], plus: [] });
  if ((b.match(HIDDEN) || []).length !== (a.match(HIDDEN) || []).length) out.push({ kind: 'hidden', minus: [], plus: [] });
  return out;
}
