import * as H from 'harper.js';
import nspell from 'nspell';
import * as ort from 'onnxruntime-web/wasm';
import { Engine } from './engine.js';
import { Neural } from './neural.js';
import { make as makeId, language } from './id/mesin.js';
let eng, linter, model, seq = 0, last;
const bytesOnly = new Map(); const real = self.fetch?.bind(self);
self.fetch = (u, o) => { const b = bytesOnly.get(String(u?.url || u)); return b ? Promise.resolve(new Response(b, { headers: { 'content-type': 'application/wasm' } })) : real(u, o); };
const H_ = {
  async init({ wasm, aff, dic, aturan, kata, inggris, dialect }) {
    bytesOnly.set('https://local.invalid/harper.wasm', wasm);
    linter = new H.LocalLinter({ binary: H.createBinaryModuleFromUrl('https://local.invalid/harper.wasm', 'full'), dialect: dialect === 'gb' ? 1 : 0 }); await linter.setup();
    const sp = nspell(aff, dic); eng = new Engine(linter, w => sp.correct(w), aturan ? makeId({ aturan: JSON.parse(aturan), kata, inggris }) : null); await eng.init(); return true;
  },
  async dialect({ dialect }) { await linter.setDialect(dialect === 'gb' ? 1 : 0); await eng.init(); eng.clear(); return true; },
  words({ words }) { eng.setWords(words); return true; },
  async check({ text, opts }) { const me = last = ++seq; return eng.check(text, opts, part => { if (part != null) self.postMessage({ at: part }); return me === last; }); },
  stop() { last = ++seq; return true; },
  async model({ wasm, tok, enc, dec }) { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; model = await Neural.load(ort, JSON.parse(tok), new Uint8Array(enc), new Uint8Array(dec)); return true; },
  async deep({ text, opts }) { if (!model) throw Error('model');                              // streams results paragraph by paragraph
    const me = last; const { mask, paragraphs } = eng.tools; const latex = opts.latex; const ps = paragraphs(text, latex).filter(p => !(opts.lists || []).some(([a, b]) => p.start >= a && p.start < b) && language(p.text) !== 'id'); let i = 0;
    for (const p of ps) { if (me !== last) return false; const { text: c, map } = mask(p.text, latex); const issues = await model.paragraph(c, map, p.text, p.start, () => me === last); await new Promise(r => setTimeout(r)); if (me !== last) return false; self.postMessage({ part: true, issues, done: ++i, total: ps.length, me }); } return true;
  },
};
self.onmessage = async e => { const { id, fn, arg } = e.data; try { self.postMessage({ id, ok: await H_[fn](arg) }); } catch (x) { self.postMessage({ id, err: String(x?.message || x) }); } };
