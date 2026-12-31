// Small on-device correction model (T5-efficient-tiny, MIT, by visheratin). Its output is never
// used as text: it is compared with the input, and only small grammatical edits above a
// confidence limit survive. Limits were set on the TETRA development half.
import { unmap } from './mask.js';
export class Unigram {
  constructor(json) { this.v = new Map(json.model.vocab.map(([p, s], i) => [p, [s, i]])); this.p = json.model.vocab.map(x => x[0]); for (const t of json.added_tokens) this.p[t.id] ??= t.content; this.max = 0; for (const k of this.v.keys()) if (k.length > this.max) this.max = k.length; this.unk = Math.min(...json.model.vocab.map(x => x[1])) - 10; }
  encode(s) { s = '▁' + s.normalize('NFKC').replace(/\s+/g, ' ').trim().replace(/ /g, '▁'); const n = s.length, best = new Float64Array(n + 1).fill(-1e18), bk = new Int32Array(n + 1), id = new Int32Array(n + 1); best[0] = 0;
    for (let i = 0; i < n; i++) { if (best[i] < -1e17) continue; for (let j = i + 1; j <= Math.min(n, i + this.max); j++) { const h = this.v.get(s.slice(i, j)); if (h && best[i] + h[0] > best[j]) { best[j] = best[i] + h[0]; bk[j] = i; id[j] = h[1]; } } if (best[i] + this.unk > best[i + 1]) { best[i + 1] = best[i] + this.unk; bk[i + 1] = i; id[i + 1] = 2; } }
    const o = []; for (let k = n; k > 0; k = bk[k]) if (!(id[k] === 2 && o.at(-1) === 2)) o.push(id[k]); return [...o.reverse(), 1]; }
  decode(a) { return a.map(i => i === 2 ? '\u0001' : this.p[i] ?? '').join('').replace(/▁/g, ' ').trim(); }
}
const ART = new Set(['a', 'an', 'the']), PREP = new Set('in on at of to for from with by into about as over between than'.split(' ')), AUX = new Set('is are was were be been has have had do does did'.split(' '));
const LIMIT = { 'art+': .7, 'art~': .7, 'art-': .5, 'prep+': .7, 'prep~': .7, 'prep-': .7, aux: .5, infl: .5, 'comma+': .5, 'comma-': .5 };
const WHY = { art: ['Check the article.', 'Periksa artikelnya (a, an, the).'], prep: ['Another preposition is more usual here.', 'Preposisi lain lebih lazim di sini.'], aux: ['Check that the verb agrees with its subject.', 'Periksa kesesuaian kata kerja dengan subjeknya.'], infl: ['Check the ending of this word: number, tense or agreement.', 'Periksa bentuk kata ini: jumlah, waktu, atau kesesuaiannya.'], comma: ['Check the comma here.', 'Periksa komanya di sini.'] };
function kind(s, t) {
  const a = s.toLowerCase(), b = t.toLowerCase(); if (/ /.test(a) || / /.test(b)) return null; const both = S => (!a || S.has(a)) && (!b || S.has(b)); const sg = !a ? '+' : !b ? '-' : '~';
  if ((a === ',' && !b) || (b === ',' && !a)) return 'comma' + sg; if (both(ART)) return 'art' + sg; if (both(PREP)) return 'prep' + sg;
  if (a && b && AUX.has(a) && AUX.has(b)) return 'aux';
  if (a && b && /^[a-z]+$/.test(s) && /^[a-z]+$/.test(t)) { let k = 0; while (k < a.length && a[k] === b[k]) k++; if (k >= 3 && k >= Math.min(a.length, b.length) - 3 && Math.max(a.length, b.length) - k <= 4 && /(?:s|ed|ing|es|d)$/.test(a + '|' + b) && /^(?:s|es|ed|d|ing|e|y|ies|ied|)$/.test(a.slice(k)) && /^(?:s|es|ed|d|ing|e|y|ies|ied|)$/.test(b.slice(k))) return 'infl'; }
  return null;
}
const words = s => [...s.matchAll(/[\p{L}\p{N}_'’-]+|[^\p{L}\p{N}_\s]/gu)].map(m => [m[0], m.index, m.index + m[0].length]);
export function diff(A, B) {                                // word LCS -> replaced blocks
  const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i][0] === B[j][0] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && A[i][0] === B[j][0]) { i++; j++; continue; } const i0 = i, j0 = j; while ((i < n || j < m) && !(i < n && j < m && A[i][0] === B[j][0])) { if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) i++; else j++; } out.push([i0, i, j0, j]); } return out;
}
export class Neural {
  constructor(ort, tok, enc, dec) { Object.assign(this, { ort, tok, enc, dec }); this.cache = new Map(); }
  static async load(ort, tokJson, encB, decB) { const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; return new Neural(ort, new Unigram(tokJson), await ort.InferenceSession.create(encB, o), await ort.InferenceSession.create(decB, o)); }
  async generate(s) {
    const { Tensor } = this.ort, T = a => new Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]); const ids = this.tok.encode(s); const mask = T(ids.map(() => 1));
    const h = Object.values(await this.enc.run({ input_ids: T(ids), attention_mask: mask }))[0]; const y = [0]; let low = 1;
    for (let k = 0; k < ids.length + 12; k++) { const r = await this.dec.run({ input_ids: T(y), encoder_attention_mask: mask, encoder_hidden_states: h }, ['logits']); const [, q, V] = r.logits.dims, d = r.logits.data, o = (q - 1) * V; let b = 0, mx = -1e9; for (let i = 0; i < V; i++) if (d[o + i] > mx) { mx = d[o + i]; b = i; } let z = 0; for (let i = 0; i < V; i++) z += Math.exp(d[o + i] - mx); low = Math.min(low, 1 / z); if (b === 1) return { text: this.tok.decode(y.slice(1)), low }; y.push(b); if (low < .3) return null; }
    return null;
  }
  // issues for one clean paragraph
  async paragraph(clean, map, src, base, alive = () => true) {
    const out = []; for (const m of clean.matchAll(/\S.*?(?:(?<!\bal)(?<!\be\.g)(?<!\bi\.e)(?<!\bFig)[.!?](?=\s+[A-Z])|$)/g)) {
      const s = m[0]; const n = s.split(' ').length; if (n < 5 || n > 60 || /[^\u0000-\u024f\u2010-\u2030]/.test(s)) continue;
      let g = this.cache.get(s); if (g === undefined) { await new Promise(r => setTimeout(r)); if (!alive()) return out; g = await this.generate(s); this.cache.set(s, g); } if (!g) continue;
      const A = words(s), B = words(g.text), D = diff(A, B); if (D.length > 4) continue;               // a rewrite, not a correction
      for (const [i0, i1, j0, j1] of D) { const t = B.slice(j0, j1).map(x => x[0]).join(' '), o = A.slice(i0, i1).map(x => x[0]).join(' '); const k = kind(o, t); if (!k || g.low < LIMIT[k]) continue;
        if (k === 'aux' && /^data$/i.test(A[i0 - 1]?.[0] || '')) continue;                          // “data are” is a style choice
        let a, b, fix; if (i0 === i1) { if (!i0) continue; if (t === ',') { a = b = A[i0 - 1][2]; a = A[i0 - 1][1]; fix = A[i0 - 1][0] + ','; } else { if (i0 >= A.length) continue; a = A[i0][1]; b = A[i0][2]; fix = t + ' ' + A[i0][0]; } } else { a = A[i0][1]; b = A[i1 - 1][2]; fix = t; if (!t) { if (o === ',') { a = A[i0 - 1][1]; fix = A[i0 - 1][0]; } else if (A[i1]) { b = A[i1][2]; fix = i0 === 0 ? A[i1][0][0].toUpperCase() + A[i1][0].slice(1) : A[i1][0]; } else continue; } }
        const sp = unmap(map, m.index + a, m.index + b); if (!sp) continue; const w = WHY[k.replace(/[+~-]$/, '')];
        out.push({ start: base + sp[0], end: base + sp[1], text: src.slice(...sp), rule: 'model-' + k, cat: 'usage', sev: 2, fix: [fix], en: w[0], idn: w[1], src: 'model', conf: g.low }); } }
    return out;
  }
}
