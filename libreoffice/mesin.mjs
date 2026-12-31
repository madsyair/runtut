// The Runtut engine as a small process beside LibreOffice: one JSON request per line on stdin, one JSON answer per line on stdout.
// It opens no connection and writes no file. Errors come back as a code, never with the text of the manuscript.
import fs from 'fs'; import readline from 'readline'; import * as H from 'harper.js'; import nspell from 'nspell'; import { Engine } from '../src/engine.js'; import { paragraph, whole } from '../src/dokumen.js';

const R = f => fs.readFileSync(new URL(f, import.meta.url));
process.on('uncaughtException', () => process.exit(3)); process.on('unhandledRejection', () => process.exit(3));

const wasm = R('harper.wasm'); globalThis.fetch = async () => new Response(wasm, { headers: { 'content-type': 'application/wasm' } });      // Harper asks for its own file through fetch; nothing else is ever fetched
const linter = new H.LocalLinter({ binary: H.createBinaryModuleFromUrl('https://local.invalid/harper.wasm', 'full'), dialect: 0 }); await linter.setup();
const sp = nspell(R('en-aff.txt'), R('en-dic.txt')), eng = new Engine(linter, w => sp.correct(w)); await eng.init(); await linter.organizedLints('We has data.', { language: 'plaintext' });
let dialect = 'us';

async function setDialect(d) { if (d === dialect) return; dialect = d; await linter.setDialect(d === 'gb' ? 1 : 0); await eng.init(); eng.clear(); }

const DO = {
  async words({ words }) { eng.setWords(words); return {}; },
  async para(q) { await setDialect(q.dialect); return paragraph(eng, q); },
  async doc(q) { await setDialect(q.dialect); return whole(eng, q); },
};
const say = o => process.stdout.write(JSON.stringify(o) + '\n');
say({ ready: true });
for await (const line of readline.createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let id = null; try { const q = JSON.parse(line); id = q.id; if (!Object.hasOwn(DO, q.do)) throw 0; say({ id, ...(await DO[q.do](q)) }); } catch { say({ id, error: true }); }
}
process.exit(0);
