// node build.mjs [--offline]: the online page in dist/online, the copy that opens from the disk in dist/offline/Runtut
import * as esbuild from 'esbuild'; import fs from 'fs';
const out = 'dist/online', N = 'node_modules/', M = process.env.MODEL || 'model/', F = N + '@fontsource/';
fs.rmSync(out, { recursive: true, force: true }); fs.rmSync('dist/offline', { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const common = { bundle: true, format: 'iife', logLevel: 'error', target: 'es2022' };
await esbuild.build({ ...common, entryPoints: ['src/worker.js'], outfile: out + '/worker.js', define: { 'import.meta.url': '"https://local.invalid/"' }, external: ['node:*', 'module', 'fs', 'path', 'worker_threads'] });
fs.renameSync(out + '/worker.js', out + '/worker.txt');
await esbuild.build({ ...common, entryPoints: ['web/app.js'], outfile: out + '/app.js' });
// Fonts travel inside the style sheet, so opening the page contacts no other host.
const font = (name, pkg, weight, style = 'normal') => `@font-face{font-family:"${name}";font-weight:${weight};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`${F}${pkg}/files/${pkg}-latin-${weight}-${style}.woff2`).toString('base64')}) format("woff2")}\n`;
fs.writeFileSync(out + '/app.css', font('Instrument Sans', 'instrument-sans', 400) + font('Instrument Sans', 'instrument-sans', 600) + font('STIX Two Text', 'stix-two-text', 400) + font('STIX Two Text', 'stix-two-text', 600) + fs.readFileSync('web/app.css', 'utf8'));
const html = fs.readFileSync('web/index.html', 'utf8'); fs.writeFileSync(out + '/index.html', html.replace('<!--CSP-->', ''));
// Every licence text in one file
const L = f => fs.readFileSync(f, 'utf8').trim(), bar = s => '\n\n' + '='.repeat(78) + '\n' + s + '\n' + '='.repeat(78) + '\n\n';
fs.writeFileSync(out + '/licences.txt', 'Runtut\n\n' + L('LICENSE') + bar('Third-party parts') + L('THIRD-PARTY.md') + [...fs.readdirSync('licenses').sort().map(f => 'licenses/' + f), F + 'instrument-sans/LICENSE', F + 'stix-two-text/LICENSE'].map(f => bar(f.replace(N, '')) + L(f)).join('') + '\n');
const files = { 'harper.wasm': N + 'harper.js/dist/harper_wasm_bg.wasm', 'en-aff.txt': N + 'dictionary-en/index.aff', 'en-dic.txt': N + 'dictionary-en/index.dic', ...(process.argv.includes('--indonesian') ? { 'id-aturan.json': 'data/id/aturan.json', 'id-kata.txt': 'data/id/kamus/kata.txt', 'id-inggris.txt': 'data/id/inggris.txt' } : {}), 'ort.wasm': N + 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'tokenizer.json': M + 'tokenizer.json', 'encoder.onnx': M + 'encoder_model_quant.onnx', 'decoder.onnx': M + 'init_decoder_quant.onnx' };
for (const [k, v] of Object.entries(files)) k.endsWith('.onnx') ? fs.writeFileSync(out + '/' + k.replace('.onnx', '.json'), JSON.stringify({ b64: fs.readFileSync(v).toString('base64') })) : fs.copyFileSync(v, out + '/' + k);
if (process.argv.includes('--offline')) {                   // every file is a script here, because a page opened from the disk may not fetch
  const o = 'dist/offline/Runtut'; fs.mkdirSync(o, { recursive: true }); for (const f of ['app.css', 'app.js', 'licences.txt']) fs.copyFileSync(out + '/' + f, o + '/' + f);
  fs.writeFileSync(o + '/worker.js', 'window.RUNTUT_WORKER=' + JSON.stringify(L(out + '/worker.txt')).replace(/</g, '\\u003c') + ';');
  for (const [k, v] of Object.entries(files)) fs.writeFileSync(`${o}/data-${k.replace(/\W/g, '-')}.js`, `window.RUNTUT_FILES[${JSON.stringify(k)}]="${fs.readFileSync(v).toString('base64')}";`);
  const csp = "default-src 'none'; script-src 'self' file: 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'self' file: 'unsafe-inline'; connect-src data: blob:; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'";
  fs.writeFileSync(o + '/Runtut.html', html.replace('<!--CSP-->', `\n<meta http-equiv="Content-Security-Policy" content="${csp}">`).replace('<script src="app.js">', '<script>window.RUNTUT_OFFLINE = true;</script>\n<script src="app.js">'));
}
console.log(fs.readdirSync(out).map(f => f + ' ' + fs.statSync(out + '/' + f).size).join('\n'));
