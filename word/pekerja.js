// The engine in the pane of Word: the same one as in the page and in LibreOffice, one paragraph or one whole document per call.
import * as H from 'harper.js';
import nspell from 'nspell';
import { Engine } from '../src/engine.js';
import { paragraph, whole, tidy } from '../src/dokumen.js';
import { language } from '../src/id/mesin.js';
let eng, linter, dialect = 'us', wasm;
self.fetch = async () => new Response(wasm, { headers: { 'content-type': 'application/wasm' } });      // Harper asks for its own file through fetch; nothing else is ever fetched
async function setDialect(d) { if (d === dialect) return; dialect = d; await linter.setDialect(d === 'gb' ? 1 : 0); await eng.init(); eng.clear(); }
const DO = {
  async init(q) {
    wasm = q.wasm; linter = new H.LocalLinter({ binary: H.createBinaryModuleFromUrl('https://local.invalid/harper.wasm', 'full'), dialect: 0 }); await linter.setup();
    const sp = nspell(q.aff, q.dic); eng = new Engine(linter, w => sp.correct(w)); await eng.init(); await linter.organizedLints('We has data.', { language: 'plaintext' }); return true;
  },
  words({ words }) { eng.setWords(words); return true; },
  // A paragraph in another language is left alone, whatever language Word has it marked as.
  async para(q) { if (language(tidy(q.text, [], []).out) === 'id') return { skip: 'bahasa', issues: [] }; await setDialect(q.dialect); return paragraph(eng, q); },
  async doc(q) { await setDialect(q.dialect); return whole(eng, q); },
};
self.onmessage = async e => { const { id, fn, arg } = e.data; try { self.postMessage({ id, ok: await DO[fn](arg) }); } catch { self.postMessage({ id, err: true }); } };
