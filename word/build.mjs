// node word/build.mjs [--paket]: the pane in word/web, with the same data files as the offline page
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const HERE = import.meta.dirname + '/', ROOT = path.resolve(HERE, '..'), N = ROOT + '/node_modules/', out = HERE + 'web/';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
const common = { bundle: true, format: 'iife', logLevel: 'error', target: 'es2022', absWorkingDir: ROOT };
await esbuild.build({ ...common, entryPoints: [HERE + 'pekerja.js'], outfile: out + 'pekerja.js', define: { 'import.meta.url': '"https://local.invalid/"' }, external: ['node:*', 'module', 'fs', 'path', 'worker_threads'] });
await esbuild.build({ ...common, entryPoints: [HERE + 'panel/panel.js'], outfile: out + 'panel.js' });
for (const [k, f] of [['harper.wasm', 'harper.js/dist/harper_wasm_bg.wasm'], ['en-aff.txt', 'dictionary-en/index.aff'], ['en-dic.txt', 'dictionary-en/index.dic']]) fs.copyFileSync(N + f, out + k);
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";
fs.copyFileSync(HERE + 'panel/panel.css', out + 'panel.css'); fs.writeFileSync(out + 'panel.html', fs.readFileSync(HERE + 'panel/panel.html', 'utf8').replace('<!--CSP-->', `\n<meta http-equiv="Content-Security-Policy" content="${csp}">`));
const L = f => fs.readFileSync(f, 'utf8').trim(), bar = s => '\n\n' + '='.repeat(78) + '\n' + s + '\n' + '='.repeat(78) + '\n\n';
fs.writeFileSync(out + 'licences.txt', 'Runtut\n\n' + L(ROOT + '/LICENSE') + bar('Third-party parts') + L(ROOT + '/THIRD-PARTY.md') + ['harper', 'harper-rust', 'dictionary-en', 'nspell', 'is-buffer'].map(f => bar(f) + L(`${ROOT}/licenses/${f}.txt`)).join('') + bar('Microsoft WebView2') + L(HERE + 'addin/WebView2-LICENSE.txt') + '\n');
console.log(fs.readdirSync(out).map(f => f + ' ' + fs.statSync(out + f).size).join(', '));
if (process.argv.includes('--paket')) {                     // also the add-in and its installer; needs the .NET SDK (8 or newer) and NSIS, on Windows or Linux
  const V = JSON.parse(fs.readFileSync(ROOT + '/package.json')).version, run = (c, ...a) => execFileSync(c, a, { stdio: ['ignore', 'ignore', 'inherit'] });
  for (const f of ['addin', 'register']) run('dotnet', 'build', HERE + f, '-c', 'Release', '-p:Version=' + V);
  fs.mkdirSync(HERE + 'dist', { recursive: true }); run('makensis', '-V2', (process.platform === 'win32' ? '/' : '-') + 'DVERSION=' + V, HERE + 'setup/installer.nsi'); console.log(fs.readdirSync(HERE + 'dist').join(', '));
}
