// Checks that need the whole manuscript: spelling variant, abbreviations, term form, citations.
import { unmap } from './mask.js';
const UKUS = `behaviour behavior|colour color|favour favor|labour labor|neighbour neighbor|honour honor|centre center|metre meter|fibre fiber|modelling modeling|modelled modeled|labelled labeled|labelling labeling|travelling traveling|programme program|analyse analyze|analysed analyzed|analysing analyzing|catalogue catalog|defence defense|judgement judgment|ageing aging|grey gray|enrol enroll|enrolment enrollment|fulfil fulfill|organisation organization|organise organize|organised organized|generalise generalize|generalised generalized|optimise optimize|optimised optimized|optimisation optimization|minimise minimize|minimised minimized|maximise maximize|maximised maximized|summarise summarize|summarised summarized|characterise characterize|characterised characterized|utilise utilize|recognise recognize|recognised recognized|standardised standardized|normalised normalized|normalisation normalization|randomised randomized|categorised categorized|emphasise emphasize|emphasised emphasized|hypothesised hypothesized|visualisation visualization|regularisation regularization|realise realize|realised realized|specialised specialized|localisation localization|parameterisation parameterization`.split('|').map(p => p.split(' '));
const US = new Map(UKUS.map(([k, s]) => [s, k])), UK = new Map(UKUS);
const COMMON = new Set('DNA RNA USA US UK EU UN AIDS HIV COVID PhD GDP SPSS PDF URL HTML XML API CPU GPU IBM NASA WHO UNESCO OECD ISBN ISSN DOI IEEE ACM APA MIT BBC IQ TV OK AI IT ANOVA MATH II III IV VI VII VIII IX XI XII SD SE CI DF ID NB PM AM AND OR NOT CD PC SQL JSON CSV'.split(' '));
const NAMES = /^(?:Markov|Bayes|Bayesian|Gauss|Gaussian|Monte|Carlo|Poisson|Kalman|Fourier|Wilcoxon|Mann|Whitney|Kruskal|Wallis|Pearson|Spearman|Bernoulli|Weibull|Dirichlet|Laplace|Newton|Hamiltonian|Lagrange|Euclidean|Hilbert|Boltzmann|Likert|English|Indonesian|Chinese|Japanese|French|German|Alzheimer|Parkinson|Penn|Stanford|Google|World|National|International|United|American|European|Asian|Kaplan|Meier|Student|Cox|Turing|Viterbi|Levenshtein)/;
const GEN = /^(?:networks?|models?|analysis|learning|translation|processing|algorithms?|methods?|regression|disease|tests?|recognition|equations?|modell?ing|semantics|linguistics|simplification|grammars?|functions?|distributions?|errors?|languages?|estimation|estimators?|classification|generation|memory|machines?|segmentation|extraction|retrieval|optimization|selection|components?|squares|likelihood|intervals?|answering|parsing|disambiguation|induction|entailment|detection|rate|ratio|index|criterion|disorder|syndrome|theory|approach|framework)$/i;
const HEAD_ID = /^(?:Produk|Indeks|Tingkat|Angka|Rasio|Garis|Nilai|Rata-rata|Metode|Analisis|Model|Standar|Persentase|Laju|Koefisien|Uji|Pendugaan|Galat|Kuadrat|Regresi|Jaringan|Pembelajaran|Kecerdasan|Komponen|Faktor|Proses|Teknik|Algoritma|Root|Mean|Principal|Machine|Artificial|Deep|Small|Ordinary|Generalized|Least|Maximum|Random|Support|Gross|Linear|Mixed)$/;
const HYPH = [['dataset', 'data set', 'data-set'], ['website', 'web site', 'web-site'], ['pretest', 'pre-test'], ['posttest', 'post-test'], ['e-learning', 'elearning'], ['email', 'e-mail'], ['database', 'data base'], ['online', 'on-line'], ['preprocessing', 'pre-processing'], ['subgroup', 'sub-group'], ['nonlinear', 'non-linear'], ['nonparametric', 'non-parametric'], ['multivariate', 'multi-variate'], ['healthcare', 'health care', 'health-care'], ['followup', 'follow-up'], ['cooperation', 'co-operation'], ['wellbeing', 'well-being'], ['decision making', 'decision-making'], ['pretrained', 'pre-trained'], ['nontrivial', 'non-trivial'], ['predefined', 'pre-defined']];
const lc1 = w => w[0].toLowerCase() + w.slice(1);
const sameCase = (m, s) => /^[A-Z]/.test(m) ? s[0].toUpperCase() + s.slice(1) : s;

export function documentChecks(text, paras, { refAt, refEnd = text.length, dialect, latex, field, words }) {
  const indo = dialect === 'id', common = new Set([...COMMON, ...(indo ? words.singkatan_umum : [])]);
  const issues = [];
  const all = [];                                              // regex over every clean paragraph, positions in the original
  const find = (re, fn) => { for (const p of paras) for (const m of p.clean.matchAll(re)) { const g = (a, b) => { const s = unmap(p.map, a, b); return s && [s[0] + p.start, s[1] + p.start]; }; fn(m, g, p); } };
  const add = (sp, o) => { if (sp) issues.push({ start: sp[0], end: sp[1], text: text.slice(...sp), sev: 2, src: 'runtut', fix: [], ...o }); };

  /* spelling variant: the chosen one wins */
  const oxford = !paras.some(p => /\b[a-z]{4,}is(?:e|ed|ing|ation)\b/i.test(p.clean.replace(/\b\w*(?:wise|rise|ercise|vise|vised|vising|mise|mised|cise|rprise|guise|raise|noise|praise|promise|premise|expertise|comprise|otherwise|precise|likewise|advertise)\w*\b/gi, '')));      // -ize throughout is accepted British spelling
  if (!indo) find(/\b[a-z]{4,}\b/gi, (m, g, p) => { const w = m[0].toLowerCase(); const alt = dialect === 'us' ? UK.get(w) : US.get(w); if (!alt || w === 'program' || w === 'meter') return;
    if (/^[A-Z]/.test(m[0]) && (!/(?:^|[.!?] )$/.test(p.clean.slice(0, m.index)) || /^ (?:[A-Z]|for |of )/.test(p.clean.slice(m.index + m[0].length)))) return;   // names keep their own spelling
    if (dialect !== 'us' && oxford && /iz(?:e|ed|ing|ation)$/.test(w)) return;
    add(g(m.index, m.index + m[0].length), { rule: 'variant', cat: 'uniformity', fix: [sameCase(m[0], alt)], en: `The manuscript is set to ${dialect === 'us' ? 'American' : 'British'} spelling.`, idn: `Naskah ini memakai ejaan ${dialect === 'us' ? 'Amerika' : 'Inggris (British)'}.` }); });

  /* one written form per term */
  if (indo) for (const forms of words.pasangan_istilah) {               // one concept, one term
    const hits = forms.map(f => { const L = []; find(new RegExp(`\\b${f}\\b`, 'gi'), (m, g, p) => { if (p.lang !== 'id' || /[(*]$/.test(p.clean.slice(0, m.index))) return; const s = g(m.index, m.index + m[0].length); if (s) L.push([s, m[0]]); }); return L; });
    if (hits.every(h => h.length)) { const k = hits[0].length >= hits[1].length ? 0 : 1; hits[1 - k].slice(0, 5).forEach(([s, w]) => add(s, { rule: 'dua-istilah', cat: 'uniformity', fix: [sameCase(w, forms[k])], en: `You also write “${forms[k]}” (${hits[k].length}×). If both mean the same, keep one.`, idn: `Anda juga menulis “${forms[k]}” (${hits[k].length}×). Jika maksudnya sama, pakai satu istilah.` })); } }
  if (!indo) for (const forms of HYPH) { const hits = {}; for (const f of forms) find(new RegExp(`\\b${f}s?\\b`, 'gi'), (m, g) => { const s = g(m.index, m.index + m[0].length); if (s) (hits[f] ||= []).push([s, m[0]]); });
    const ks = Object.keys(hits); if (ks.length < 2) continue; const best = ks.sort((a, b) => hits[b].length - hits[a].length)[0];
    for (const k of ks) if (k !== best) for (const [s, t] of hits[k]) add(s, { rule: 'term-form', cat: 'uniformity', fix: [sameCase(t, best) + (/s$/i.test(t) && !/s$/.test(best) ? 's' : '')], en: `You also write “${best}” (${hits[best].length}×). Keep one form.`, idn: `Anda juga menulis “${best}” (${hits[best].length}×). Pakai satu bentuk saja.` }); }

  /* abbreviations */
  const def = new Map(), uses = new Map();
  find(/(?<![\w-])((?:[A-Za-z][\w'’]*[ -]){1,8})\(([A-Z][A-Za-z]*[A-Z]|[A-Z]{2,})s?\)/g, (m, g, p) => {
    const ab = m[2]; const ws = m[1].trim().split(/[ -]/); const L = ab.toLowerCase(); let k = ws.length - 1, j = L.length - 1;
    const init = ws.map(w => w[0].toLowerCase()).join(''); const at = init.lastIndexOf(L); let from = -1;
    if (at >= 0) from = at; else { for (let i = ws.length - 1; i >= 0 && from < 0; i--) if (ws[i][0].toLowerCase() === L[0] && ws.length - i <= L.length + 2 && ws.length - i >= Math.min(2, L.length - 1) && sub(L, ws.slice(i).join('').toLowerCase())) from = i; }
    if (from < 0) return;
    let off = 0, c = 0; const raw = m[1].trimEnd(); for (const t of raw.matchAll(/[^ -]+/g)) { if (c++ === from) { off = t.index; break; } }
    const long = raw.slice(off); const s0 = m.index + off, pos = p.start + (p.map[s0] >= 0 ? p.map[s0] : 0);
    const abAt = m.index + m[0].lastIndexOf(ab); const d = { long, pos, span: g(s0, abAt + ab.length + (m[0].endsWith('s)') ? 1 : 0) + 1) };
    (def.get(ab) || def.set(ab, []).get(ab)).push(d);
    const lw = long.split(/[ -]/);
    if (p.lang === 'id' ? HEAD_ID.test(lw[0]) && lw.length > 1 && lw.slice(1).some(w => /^[A-Z][a-z]/.test(w)) : lw.length > 1 && GEN.test(lw.at(-1)) && lw.filter(w => /^[A-Z]/.test(w)).length > 1 && !lw.some(w => NAMES.test(w) || /[A-Z].*[A-Z]/.test(w))) {
      const start = /(?:^|[.!?] )$/.test(p.clean.slice(0, s0)); const low = long.replace(/\b[A-Z](?=[a-z])/g, c => c.toLowerCase());
      add(g(s0, s0 + long.length), { rule: 'abbr-caps', cat: 'terms', sev: 1, fix: [start ? low[0].toUpperCase() + low.slice(1) : low], en: 'A common-noun term stays in lower case even when its abbreviation is in capitals.', idn: 'Istilah umum tetap huruf kecil walaupun singkatannya huruf kapital.' });
    }
  });
  find(/(?<![\w-])([A-Z][A-Z0-9]{1,6})(s?)(?![\w-])/g, (m, g, p) => { const s = g(m.index, m.index + m[0].length); if (s) (uses.get(m[1]) || uses.set(m[1], []).get(m[1])).push(s); });
  for (const [ab, ds] of def) {
    if (ds.length > 1) { const inAbs = ds.length === 2 && text.slice(ds[0].pos, ds[1].pos).split(/\n/).length > 1;    // abstract and body may each define it
      ds.slice(inAbs ? 2 : 1).forEach(d => add(d.span, { rule: 'abbr-twice', cat: 'terms', fix: [ab], en: `“${ab}” is already defined. Use the abbreviation alone.`, idn: `“${ab}” sudah didefinisikan. Cukup pakai singkatannya.` })); }
    const n = (uses.get(ab) || []).length;
    if (n <= ds.length && ds[0].span) add(ds[0].span, { rule: 'abbr-unused', cat: 'terms', sev: 1, fix: [ds[0].long], en: `“${ab}” is defined but not used again. The abbreviation may be unnecessary.`, idn: `“${ab}” didefinisikan tetapi tidak dipakai lagi. Singkatan ini mungkin tidak perlu.` });
  }
  for (const [ab, us] of uses) if (!def.has(ab) && us.length > 2 && !common.has(ab) && !field?.abbrSet.has(ab) && !/\d/.test(ab) && !new RegExp(`${ab}s? \\(`).test(text)) add(us[0], { rule: 'abbr-undefined', cat: 'terms', en: `“${ab}” is used ${us.length} times but never defined. Spell it out at first use.`, idn: `“${ab}” dipakai ${us.length} kali tetapi belum didefinisikan. Tulis lengkap pada pemakaian pertama.` });

  /* data is / data are */
  if (!indo) {
  const di = [], da = []; const inPhrase = (m, p) => /\b(?:of|in|from|on|with|for|to|by)\s+(?:the |these |our |this |their |its )?(?:[a-z]+ )?$/i.test(p.clean.slice(0, m.index));
  find(/\bdata (is|was|has) /g, (m, g, p) => inPhrase(m, p) || di.push(g(m.index + 5, m.index + 5 + m[1].length))); find(/\bdata (are|were|have) /g, (m, g, p) => inPhrase(m, p) || da.push(1));
  if (di.length && da.length) { const f = { is: 'are', was: 'were', has: 'have' }; di.forEach(s => s && add(s, { rule: 'data-number', cat: 'uniformity', fix: [f[text.slice(...s)]].filter(Boolean), en: '“Data” is treated as singular here and plural elsewhere. Keep one; APA uses the plural.', idn: '“Data” dianggap tunggal di sini dan jamak di tempat lain. Pilih satu; APA memakai jamak.' })); }
  }

  /* repeated openings */
  for (const p of paras) { const st = [...p.clean.matchAll(/(?:^|[.!?] )([A-Z][a-z]+(?: [a-z]+)?)/g)]; for (let i = 2; i < st.length; i++) if (st[i][1] === st[i - 1][1] && st[i][1] === st[i - 2][1]) { const a = st[i].index + st[i][0].length - st[i][1].length; const s = unmap(p.map, a, a + st[i][1].length); if (s) add([s[0] + p.start, s[1] + p.start], { rule: 'same-start', cat: 'tone', sev: 1, info: true, en: 'Three sentences in a row start the same way.', idn: 'Tiga kalimat berturut-turut diawali kata yang sama.' }); } }

  for (const m of (refAt < 0 ? text : text.slice(0, refAt) + ' '.repeat(refEnd - refAt) + text.slice(refEnd)).matchAll(/\bet al(?= \((?:1[89]|20)\d\d)/g)) add([m.index, m.index + 5], { rule: 'etal', cat: 'notation', sev: 3, fix: ['et al.'], en: 'Write “et al.”: a full stop after “al” only.', idn: 'Penulisan yang benar “et al.”, titik hanya setelah “al”.' });
  if (!latex) citations(text, refAt, refEnd, add);
  return { issues, stats: stats(paras, text) };
}
function sub(a, b) { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length; }

function citations(text, refAt, refEnd, add) {
  if (refAt < 0) return;
  const body = text.slice(0, refAt) + ' '.repeat(refEnd - refAt) + text.slice(refEnd), refs = text.slice(refAt, refEnd).replace(/^.*(?:\n|$)/, ''); const off = refEnd - refs.length;
  const N = "[A-Z\\u00c0-\\u00de][\\w\\u00c0-\\u024f'’-]+", cited = new Map(); const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
  const put = (n, y, a, b) => { const k = norm(n) + '|' + y; if (!cited.has(k)) cited.set(k, [n, y, a, b]); };
  for (const m of body.matchAll(/\(([^()]*?\b(?:1[89]|20)\d\d[a-z]?[^()]*?)\)/g)) { let o = m.index + 1; for (const part of m[1].split(';')) { const q = new RegExp(`(${N})(?:,? (?:&|and|dan) ${N}|(?:, ${N})*,? (?:&|and|dan) ${N}| et al\\.?|,? dkk\\.?)?,? ((?:1[89]|20)\\d\\d[a-z]?)`).exec(part); if (q && !/^(?:January|February|March|April|May|June|July|August|September|October|November|December|Januari|Februari|Maret|Mei|Juni|Juli|Agustus|Oktober|Desember|Tabel|Gambar|Bagian|Versi|Tahun|Sensus|Spring|Summer|Autumn|Fall|Winter|Table|Figure|Section|Version)$/.test(q[1])) put(q[1], q[2], o + q.index, o + q.index + q[0].length); o += part.length + 1; } }
  for (const m of body.matchAll(new RegExp(`(${N})(?: (?:and|dan|&) ${N}| et al\\.?|,? dkk\\.?)?(?:'s|’s)? \\(((?:1[89]|20)\\d\\d[a-z]?)\\)`, 'g'))) put(m[1], m[2], m.index, m.index + m[0].length);
  const entries = []; for (const m of refs.matchAll(/[^\n]+/g)) { const y = /\b((?:1[89]|20)\d\d[a-z]?)\b/.exec(m[0]); const n = new RegExp(N).exec(m[0]); if (y && n && !/^\s*\[?\d+[\].]/.test(m[0])) entries.push({ n: n[0], y: y[1], a: off + m.index, b: off + m.index + Math.min(m[0].length, n.index + n[0].length), line: norm(m[0]) }); }
  if (entries.length && cited.size) {
    const near = (k) => { const [n, y] = k.split('|'); return entries.some(e => e.line.slice(0, 60).includes(n) && e.line.includes(y)); };
    for (const [k, [n, y, a, b]] of cited) if (!near(k)) add([a, b], { rule: 'cite-missing', cat: 'uniformity', sev: 3, en: `${n} (${y}) is cited here but is not in the reference list.`, idn: `${n} (${y}) disitasi di sini tetapi tidak ada di daftar pustaka.` });
    for (const e of entries) if (![...cited.keys()].some(k => { const [n, y] = k.split('|'); return y === e.y && e.line.slice(0, 60).includes(n); })) add([e.a, e.b], { rule: 'cite-unused', cat: 'uniformity', en: `This reference (${e.n}, ${e.y}) is never cited in the text.`, idn: `Pustaka ini (${e.n}, ${e.y}) tidak pernah disitasi dalam naskah.` });
  }
  const nums = [...refs.matchAll(/^\s*\[(\d+)\]/gm)].map(m => +m[1]); if (nums.length) { const have = new Set(nums), used = new Set();
    for (const m of body.matchAll(/\[(\d+(?:\s?[,;–-]\s?\d+)*)\]/g)) { for (const t of m[1].split(/[,;]/)) { const [x, y] = t.split(/[–-]/).map(Number); for (let i = x; i <= (y || x) && i < x + 200; i++) { used.add(i); if (!have.has(i)) add([m.index, m.index + m[0].length], { rule: 'cite-missing', cat: 'uniformity', sev: 3, en: `Reference [${i}] is cited but not listed.`, idn: `Pustaka [${i}] disitasi tetapi tidak ada di daftar.` }); } } }
    for (const m of refs.matchAll(/^\s*\[(\d+)\]/gm)) if (!used.has(+m[1])) { const a = off + m.index + m[0].indexOf('['); add([a, a + m[1].length + 2], { rule: 'cite-unused', cat: 'uniformity', en: `Reference [${m[1]}] is never cited.`, idn: `Pustaka [${m[1]}] tidak pernah disitasi.` }); } }
}
function stats(paras) {
  let words = 0, sents = 0, passive = 0, long = 0; for (const p of paras) for (const s of p.clean.split(/(?<=[.!?]) +(?=[A-Z])/)) { const n = (s.match(/[\p{L}\p{N}’'-]+/gu) || []).length; if (n < 3) { words += n; continue; } words += n; sents++; if (n > 40) long++; if (p.lang === 'id' ? /\bdi(?!antara|mana)[a-z]{3,}\b/.test(s) : /\b(?:is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w+ed|shown|found|given|taken|made|known|seen|chosen|done|drawn|held|written|built|kept)\b/i.test(s)) passive++; }
  return { words, sents, avg: sents ? words / sents : 0, passive: sents ? passive / sents : 0, long };
}
