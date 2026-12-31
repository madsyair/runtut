// node libreoffice/build.mjs <folder with the unpacked Node.js downloads> [linux-x64 ...]: one Runtut-<version>-<system>.oxt per system in dist/libreoffice
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { FIELDS } from '../src/fields.js';
export const NODE = 'v26.15.1'; const ROOT = path.resolve(import.meta.dirname, '..'), N = ROOT + '/node_modules/', HERE = ROOT + '/libreoffice/';
const [bins, ...only] = process.argv.slice(2), V = JSON.parse(fs.readFileSync(ROOT + '/package.json')).version, OUT = ROOT + '/dist/libreoffice/';
const PLATFORM = { 'linux-x64': 'linux_x86_64', 'linux-arm64': 'linux_aarch64', 'win-x64': 'windows_x86_64', 'win-arm64': 'windows_aarch64', 'darwin-arm64': 'macosx_aarch64', 'darwin-x64': 'macosx_x86_64' };
const L = f => fs.readFileSync(f, 'utf8').trim(), bar = s => '\n\n' + '='.repeat(78) + '\n' + s + '\n' + '='.repeat(78) + '\n\n';
for (const sys of only.length ? only : ['linux-x64']) {
  const tmp = OUT + 'isi-' + sys, node = `${bins}/node-${NODE}-${sys}/`; fs.rmSync(tmp, { recursive: true, force: true }); fs.cpSync(HERE + 'ext', tmp, { recursive: true, filter: f => !f.includes('__pycache__') });
  fs.mkdirSync(tmp + '/mesin', { recursive: true });
  await esbuild.build({ entryPoints: [HERE + 'mesin.mjs'], outfile: tmp + '/mesin/mesin.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node26', logLevel: 'error' });
  for (const [k, f] of [['harper.wasm', 'harper.js/dist/harper_wasm_bg.wasm'], ['en-aff.txt', 'dictionary-en/index.aff'], ['en-dic.txt', 'dictionary-en/index.dic']]) fs.copyFileSync(N + f, tmp + '/mesin/' + k);
  const exe = sys.startsWith('win') ? 'node.exe' : 'node'; fs.copyFileSync(node + (exe === 'node' ? 'bin/' : '') + exe, tmp + '/mesin/' + exe);
  if (sys === 'linux-' + process.arch) execFileSync('strip', [tmp + '/mesin/' + exe]);                       // only here: stripping breaks the signature on a Mac
  fs.writeFileSync(tmp + '/bidang.json', JSON.stringify(Object.entries(FIELDS).map(([k, f]) => [k, f.en, f.idn])));
  fs.writeFileSync(tmp + '/licences.txt', 'Runtut\n\n' + L(ROOT + '/LICENSE') + bar('Third-party parts') + L(ROOT + '/THIRD-PARTY.md') + ['harper', 'dictionary-en', 'nspell', 'is-buffer'].map(f => bar(f) + L(`${ROOT}/licenses/${f}.txt`)).join('') + bar('Node.js ' + NODE) + L(node + 'LICENSE') + '\n');
  fs.writeFileSync(tmp + '/description.xml', L(HERE + 'ext/description.xml').replace('@VERSION@', V).replace('@PLATFORM@', PLATFORM[sys]));
  const oxt = `${OUT}Runtut-${V}-${sys}.oxt`; fs.rmSync(oxt, { force: true }); execFileSync('zip', ['-qrX9', oxt, '.'], { cwd: tmp }); fs.rmSync(tmp, { recursive: true }); console.log(path.basename(oxt), (fs.statSync(oxt).size / 1e6).toFixed(1) + ' MB');
}
