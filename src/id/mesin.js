// Indonesian checker. The rules and word lists are data (data/id); libreoffice/pythonpath/runtut_inti.py
// is the same engine in Python, and test/id.mjs checks that both give the same answer.
const BOUND = ['antar', 'pasca', 'non', 'sub', 'multi', 'pra', 'swa', 'nir', 'sosio', 'mikro', 'makro', 'semi', 'infra', 'ultra', 'intra', 'inter', 'ekstra', 'geo', 'bio', 'agro', 'auto', 'anti', 'se'];
const CLITIC = ['nyalah', 'nyakah', 'nya', 'ku', 'mu', 'lah', 'kah'];
const NASAL = { b: 'mem', f: 'mem', p: 'mem', v: 'mem', d: 'men', c: 'men', j: 'men', z: 'men', t: 'men', s: 'men', g: 'meng', h: 'meng', k: 'meng', a: 'meng', i: 'meng', u: 'meng', e: 'meng', o: 'meng' };
const AFFIX = [/^di(.{3,}?)(kan|i|)$/, /^(ter|ber)(.{4,}?)(kan|i|an|)$/, /^(?:ke|pe|per)(.{4,}?)an$/, /^(?:ke)(ter|tidak|ber)(.{3,}?)an$/, /^(?:me|pe)(ng|ny|m|n|)(.{4,}?)(kan|i|an|)$/, /^(.{4,}?)(kan|i)$/, /^(.{4,})isasi$/];
const LETTER = 'A-Za-zÀ-ɏ', ABC = 'abcdefghijklmnopqrstuvwxyz';
const UP = /^[A-ZÀ-ÖØ-Þ]/, LOW = /^[a-zß-öø-ÿ]/;
const TOKEN = new RegExp(`[${LETTER}]+(?:[-'’][${LETTER}]+)*`, 'g'), QUOTE = /[“"][^“”"\n]{1,400}[”"]/g;
const LINK = /(?:https?:\/\/|www\.|doi:)[^ \n]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]+/g;
const F_ID = new Set('yang dan di dengan untuk pada dari dalam ini adalah tidak ke oleh atau sebagai dapat'.split(' ')), F_EN = new Set('the of and to in is that for with as are this by was from on be'.split(' '));
export const MAX = 20000;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const cased = (from, s) => UP.test(from) && s ? s[0].toUpperCase() + s.slice(1) : s;
export const tidy = t => t.replace(/[\r\t\x0b\x0c\x1c-\x1f\x85\u00a0\u2009\u2028\u2029\u202f\ufeff]/g, ' ').replace(LINK, m => 'X'.repeat(m.length));
const tokens = text => [...text.matchAll(TOKEN)].map(m => ({ w: m[0], l: m[0].toLowerCase(), a: m.index, b: m.index + m[0].length }));
// 'id' or 'en', from the function words
export function language(text) { let i = 0, e = 0; for (const t of tokens(text)) { if (F_ID.has(t.l)) i++; if (F_EN.has(t.l)) e++; } return e > i ? 'en' : i || e ? 'id' : null; }

export function make({ aturan: D, kata, inggris }) {
  const LEX = new Map(), ROOT = new Set();                       // word -> how common, 0 to 16 (log2 of a Wikipedia article count)
  for (const l of kata.split('\n')) if (l) { const r = l.endsWith('!'), [w, c] = (r ? l.slice(0, -1) : l).split(' '); LEX.set(w, +c || 0); if (r) ROOT.add(w); }
  for (const w of [...D.istilah, ...D.sah]) if (!LEX.has(w)) LEX.set(w, 0);
  const EN = new Set(inggris.split('\n')), BOUNDSET = new Set(D.terikat), NOUN = new Set(D.di_benda), PLACE = new Set(D.tempat); let own = new Set();
  const RULES = D.aturan.map((r, n) => ({ ...r, n, rx: new RegExp(r.re, r.cs ? 'gd' : 'gdi'), not: r.kecuali_isi && new RegExp(r.kecuali_isi), need: r.wajib_isi && new RegExp(r.wajib_isi), head: r.bukan_awal && new RegExp(r.bukan_awal) }));
  const EXAMPLE = {}; for (const r of D.pesan) EXAMPLE[r.id] = r;
  let memo = new Map(); const known = w => { let v = memo.get(w); if (v === undefined) memo.set(w, v = w.length > 64 || LEX.has(w) || own.has(w) || w.split('-').every(x => !x || plain(x))); return v; };
  function plain(w) { for (let n = 0; n < 3; n++) { if (LEX.has(w) || own.has(w) || BOUND.some(a => w.startsWith(a) && w.length - a.length >= 4 && LEX.has(w.slice(a.length))) || affixed(w)) return true; const k = CLITIC.find(k => w.endsWith(k) && w.length - k.length >= 3); if (!k) return false; w = w.slice(0, -k.length); } return false; }
  function affixed(w) { let m;
    if ((m = AFFIX[0].exec(w)) && !PLACE.has(m[1]) && !PLACE.has(m[1] + m[2]) && ROOT.has(m[1])) return true;
    if ((m = AFFIX[1].exec(w)) && ROOT.has(m[2])) return true;
    if ((m = AFFIX[2].exec(w)) && ROOT.has(m[1])) return true;
    if ((m = AFFIX[3].exec(w)) && (LEX.has(m[1] + m[2]) || LEX.has(m[2]) || LEX.has(m[2] + 'an'))) return true;
    if ((m = AFFIX[4].exec(w)) && ROOT.has(m[2]) && NASAL[m[2][0]] === 'me' + m[1] && !/^[ptks][aiueo]/.test(m[2])) return true;
    if ((m = AFFIX[5].exec(w)) && LEX.has('me' + m[1] + m[2])) return true;
    if (/(?:kan|i)$/.test(w) && LEX.has('di' + w)) return true;                                                 // kami terapkan
    return !!((m = AFFIX[6].exec(w)) && (LEX.has(m[1]) || LEX.has(m[1] + 'al') || EN.has(m[1] + 'ize'))); }
  function assimilate(w) { const m = /^(di|)(mem|men|meng|pem|pen|peng)([ptks])([aiueo][a-z]+)$/.exec(w); if (!m) return null; const [, , a, c, s] = m;
    if (!{ mem: 'p', pem: 'p', men: 'ts', pen: 'ts', meng: 'k', peng: 'k' }[a].includes(c)) return null; const f = a[0] + 'e' + { p: 'm', t: 'n', s: 'ny', k: 'ng' }[c] + s; return known(f) ? f : null; }
  function doubleK(w) { const m = /^((?:me|di)[a-z]{3,})kan(nya|)$/.exec(w); if (!m) return null; const f = m[1] + 'kkan'; return LEX.has(f) && (LEX.get(w) || 0) < LEX.get(f) ? f + m[2] : null; }      // menunjukan
  function suggest(w) { const o = new Set(), t = x => { if (LEX.has(x)) o.add(x); };
    for (let i = 0; i <= w.length; i++) { const a = w.slice(0, i), b = w.slice(i); if (b) t(a + b.slice(1)); if (b.length > 1) t(a + b[1] + b[0] + b.slice(2)); for (const c of ABC) { if (b) t(a + c + b.slice(1)); t(a + c + b); } }
    const d = x => Math.abs(x.length - w.length); return [...o].sort((a, b) => LEX.get(b) - LEX.get(a) || d(a) - d(b) || (a < b ? -1 : 1)).slice(0, 3); }
  const fill = (s, m) => s.replace(/\$(\^?)(\d)/g, (_, up, k) => { const x = m[k] ?? ''; return up ? x.slice(0, 1).toUpperCase() + x.slice(1) : x; });

  // Marks for one paragraph: {a, b, rule, kel, sev, fix}. bidang: research field, picks the field rules.
  function check(raw, { bidang = 'general' } = {}) {
    if (raw.length > MAX) return []; const text = tidy(raw), out = [], T = tokens(text), quotes = [...text.matchAll(QUOTE)].map(m => [m.index, m.index + m[0].length]);
    const add = (a, b, rule, kel, sev, fix, pr = 5) => { if (a < b && !quotes.some(q => a >= q[0] && b <= q[1])) out.push({ a, b, rule, kel, sev, fix: fix.filter(x => x !== text.slice(a, b)), pr }); };
    const E = 'Ejaan', P = 'Imbuhan dan kata depan';
    for (let i = 0; i < T.length; i++) { const t = T[i], n = T[i + 1], near = n && n.a === t.b + 1 && text[t.b] === ' ', small = n && LOW.test(n.w), Cap = UP.test(t.w); let f, m;
      if (own.has(t.l) || /^[A-Z]{2,5}$/.test(t.w)) continue;                                                      // abbreviations
      if (has(D.baku, t.l) && !(Cap && EN.has(t.l))) { add(t.a, t.b, 'takbaku', E, 3, [cased(t.w, D.baku[t.l])]); continue; }
      if (!Cap && (m = /^([a-z]{4,})(nya)$/.exec(t.l)) && has(D.baku, m[1])) { add(t.a, t.b, 'takbaku', E, 3, [D.baku[m[1]] + m[2]]); continue; }
      if (has(D.ragam, t.l)) { add(t.a, t.b, 'cakapan', 'Ragam', 2, [cased(t.w, D.ragam[t.l])]); continue; }
      if (t.l === 'di' && near && small && !NOUN.has(n.l) && (LEX.has('di' + n.l) || (/^[a-z]+(kan|i)$/.test(n.l) && !ROOT.has(n.l) && LEX.has('me' + n.l)))) { add(t.a, n.b, 'di-terpisah', P, 3, [t.w + n.l]); i++; continue; }
      if (BOUNDSET.has(t.l) && near && small && known(n.l) && !/^(dan|atau|yang|di|ke|dari)$/.test(n.l)) { add(t.a, n.b, 'terikat', P, 3, [t.w + n.l]); i++; continue; }
      if (t.l.length < 3) continue;
      if (f = doubleK(t.l)) { add(t.a, t.b, 'kan-ganda', P, 3, [cased(t.w, f)]); continue; }
      if (known(t.l) || /-(?:Nya|Mu|Ku)$/.test(t.w) || /^s['’]/.test(t.l)) continue; const start = t.a === 0 || /[.!?]\s+["“(]?$/.test(text.slice(Math.max(0, t.a - 4), t.a));
      if ((Cap && !start) || /[A-Z]{2,}|[a-z][A-Z]/.test(t.w)) continue;                                            // names and codes
      if (f = assimilate(t.l)) { add(t.a, t.b, 'peluluhan', P, 3, [cased(t.w, f)]); continue; }
      if ((m = /^(di|ke)(.{3,})$/.exec(t.l)) && PLACE.has(m[2])) { add(t.a, t.b, 'di-serangkai', P, 3, [cased(t.w, m[1] + ' ' + m[2])]); continue; }
      if ((m = /^(.{3,})pun$/.exec(t.l)) && known(m[1])) { add(t.a, t.b, 'pun', P, 3, [cased(t.w, m[1] + ' pun')]); continue; }
      if (t.l.includes('-') && t.l.split('-').every(x => !x || EN.has(x) || known(x) || x.length < 3)) continue;
      if ((m = /^(di|meng|men|mem|me|ter|ber)(.{4,}?)(kan|i|nya)?$/.exec(t.l)) && EN.has(m[2]) && !ROOT.has(m[2])) { add(t.a, t.b, 'hibrida', E, 2, []); continue; }
      if (EN.has(t.l) || EN.has(t.l.replace(/s$/, ''))) continue;                                                  // a foreign word
      const s = suggest(t.l); if (t.l.length > 4 && s.length && LEX.get(s[0]) >= 7 && !(start && Cap && t.l.length < 8)) add(t.a, t.b, 'ejaan', E, 2, s.map(x => cased(t.w, x)), 6); }      // unknown words stay quiet unless the suggestion is a common word
    for (const r of RULES) { if (r.bidang && !r.bidang.includes(bidang)) continue;
      for (const m of text.matchAll(r.rx)) { const g = m.indices[r.g]; if (!g) continue; const [a, b] = g, k = text.slice(0, a).search(/[^.!?;:\n]*$/), before = text.slice(k, a);
        if (r.id === 'koma-tetapi' && /\bakan$/i.test(text.slice(0, a + m[1].length))) continue;
        if (r.tanpa_koma_sebelum && text.slice(Math.max(k, a - r.tanpa_koma_sebelum), a).includes(',')) continue;
        if (r.not && r.not.test(m[0])) continue; if (r.need && !r.need.test(before)) continue; if (r.head && r.head.test(before)) continue;
        if (r.kecuali && r.kecuali.includes(m[1].toLowerCase())) continue; if (r.kecuali2 && r.kecuali2.includes(m[2].toLowerCase())) continue;
        if (r.wajib_beda && m[0].slice(m[1].length, m[0].length - m[2].length) === r.wajib_beda) continue;
        if (r.bukan_tanya) { const e = /[.!?\n]/.exec(text.slice(b)); if (e && e[0] === '?') continue; }
        const cur = text.slice(a, b), p = r.peta && r.peta[cur.toLowerCase().replace(/,$/, '')] || r.peta && r.peta[cur.toLowerCase()];
        add(a, b, r.id, r.kel, r.sev, p ? p.map(x => r.tetap ? x : cased(cur, x)) : (r.fix || []).map(x => fill(x, m)), 10 + r.n / 1000); } }
    out.sort((x, y) => y.sev - x.sev || y.pr - x.pr || x.a - y.a); const ok = []; for (const x of out) if (!ok.some(y => x.a < y.b && x.b > y.a)) ok.push(x);      // one mark per span
    return ok.sort((x, y) => x.a - y.a); }
  const info = {}; for (const r of [...D.pesan, ...D.aturan]) info[r.id] = { idn: r.idn, en: r.en };
  return { check, known, info, rules: D, setWords(ws) { own = new Set([...ws].map(w => w.toLowerCase())); memo = new Map(); } };
}
