// node libreoffice/build.mjs <folder with the unpacked Node.js downloads> [linux-x64 ...]: one Runtut-<version>-<system>.oxt per system in dist/libreoffice
import * as esbuild from 'esbuild'; import fs from 'fs'; import { createHash } from 'crypto'; import path from 'path'; import { execFileSync } from 'child_process'; import { FIELDS } from '../src/fields.js';
export const NODE = 'v26.15.1'; const ROOT = path.resolve(import.meta.dirname, '..'), N = ROOT + '/node_modules/', HERE = ROOT + '/libreoffice/';
const [bins, ...only] = process.argv.slice(2), V = JSON.parse(fs.readFileSync(ROOT + '/package.json')).version, OUT = ROOT + '/dist/libreoffice/';
// SHA-256 of the program itself, taken from downloads that matched SHASUMS256.txt of nodejs.org. Another file is refused.
const SHA = { 'linux-x64': '6ed25b3b5f44fc7cc4802bd4e71535b0a55a0b693f4d60c7f134b0ee06042a33', 'linux-arm64': '62ef2e996f2243b00e542354359321a1fad6325906847ae49f6df1db3c2b5f5b', 'win-x64': 'b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e', 'win-arm64': '149eaec8839d431e279706dd85edb1d3405571a1f70b40cea217ee6500929ba4', 'darwin-arm64': '7bc30ef77e903a8c55b5a37593066215598f18069d0f054d4b90db5011749470', 'darwin-x64': 'e1c662e6fbcaa462bebf5aad30346e71c77ee18fb4b82cce2acdef5613985bda' };
const PLATFORM = { 'linux-x64': 'linux_x86_64', 'linux-arm64': 'linux_aarch64', 'win-x64': 'windows_x86_64', 'win-arm64': 'windows_aarch64', 'darwin-arm64': 'macosx_aarch64', 'darwin-x64': 'macosx_x86_64' };
const L = f => fs.readFileSync(f, 'utf8').trim(), bar = s => '\n\n' + '='.repeat(78) + '\n' + s + '\n' + '='.repeat(78) + '\n\n';
for (const sys of only.length ? only : ['linux-x64']) {
  const tmp = OUT + 'isi-' + sys, node = `${bins}/node-${NODE}-${sys}/`; fs.rmSync(tmp, { recursive: true, force: true }); fs.cpSync(HERE + 'ext', tmp, { recursive: true, filter: f => !f.includes('__pycache__') });
  fs.mkdirSync(tmp + '/mesin', { recursive: true });
  await esbuild.build({ entryPoints: [HERE + 'mesin.mjs'], outfile: tmp + '/mesin/mesin.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node26', logLevel: 'error' });
  for (const [k, f] of [['harper.wasm', 'harper.js/dist/harper_wasm_bg.wasm'], ['en-aff.txt', 'dictionary-en/index.aff'], ['en-dic.txt', 'dictionary-en/index.dic']]) fs.copyFileSync(N + f, tmp + '/mesin/' + k);
  const exe = sys.startsWith('win') ? 'node.exe' : 'node'; if (createHash('sha256').update(fs.readFileSync(node + (exe === 'node' ? 'bin/' : '') + exe)).digest('hex') !== SHA[sys]) { fs.rmSync(tmp, { recursive: true }); throw Error(`${sys}: this is not the program from Node.js ${NODE}`); }
  fs.copyFileSync(node + (exe === 'node' ? 'bin/' : '') + exe, tmp + '/mesin/' + exe);
  if (sys === 'linux-' + process.arch) execFileSync('strip', [tmp + '/mesin/' + exe]);                       // only here: stripping breaks the signature on a Mac
  fs.writeFileSync(tmp + '/bidang.json', JSON.stringify(Object.entries(FIELDS).map(([k, f]) => [k, f.en, f.idn])));
  fs.writeFileSync(tmp + '/licences.txt', 'Runtut\n\n' + L(ROOT + '/LICENSE') + bar('Third-party parts') + L(ROOT + '/THIRD-PARTY.md') + ['harper', 'harper-rust', 'dictionary-en', 'nspell', 'is-buffer'].map(f => bar(f) + L(`${ROOT}/licenses/${f}.txt`)).join('') + bar('Node.js ' + NODE) + L(node + 'LICENSE') + '\n');
  fs.writeFileSync(tmp + '/description.xml', L(HERE + 'ext/description.xml').replace('@VERSION@', V).replace('@PLATFORM@', PLATFORM[sys]));
  const oxt = `${OUT}Runtut-${V}-${sys}.oxt`; fs.rmSync(oxt, { force: true }); execFileSync('zip', ['-qrX9', oxt, '.'], { cwd: tmp }); fs.rmSync(tmp, { recursive: true }); console.log(path.basename(oxt), (fs.statSync(oxt).size / 1e6).toFixed(1) + ' MB');
}
