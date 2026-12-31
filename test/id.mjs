// Every Indonesian rule has wrong and right examples in data/id/aturan.json; both engines must agree on all of them.
import fs from 'fs'; import { execFileSync } from 'child_process'; import { make } from '../src/id/mesin.js';
const R = f => fs.readFileSync(new URL('../data/id/' + f, import.meta.url), 'utf8'), D = JSON.parse(R('aturan.json')), M = make({ aturan: D, kata: R('kamus/kata.txt'), inggris: R('inggris.txt') });
let n = 0, bad = []; const ok = (c, m) => { n++; if (!c) bad.push(m); }, all = [];
for (const r of [...D.pesan, ...D.aturan]) { const o = { bidang: r.bidang?.[0] || 'general' }; ok(r.salah?.length && r.benar?.length, r.id + ': no example');
  for (const s of r.salah) { all.push([s, o.bidang]); const F = M.check(s, o); ok(F.some(x => x.rule === r.id), `${r.id} silent on: ${s} [${F.map(x => x.rule)}]`); }
  for (const s of r.benar) { all.push([s, o.bidang]); const F = M.check(s, o).filter(x => x.sev > 1 || x.rule === r.id); ok(!F.length, `right sentence marked: ${s} [${F.map(x => x.rule + ':' + s.slice(x.a, x.b))}]`); } }
for (const [w, s] of JSON.parse(fs.readFileSync(new URL('id-kalimat.json', import.meta.url)))) { all.push([s, 'general']); const F = M.check(s).filter(x => x.sev > 1); ok(w ? w.split(',').every(k => F.some(x => x.rule === k)) : !F.length, `${w || 'right'}: ${s} [${F.map(x => x.rule + ':' + s.slice(x.a, x.b))}]`); }
all.push(['𝛼 dan 😀 di analisa,karena aktifitas nya', 'general'], ['', 'general'], ['x'.repeat(200) + ' dimana', 'general'], ['a\u00a0b\tdimana', 'general']);
const py = JSON.parse(execFileSync('python3', [new URL('../libreoffice/pythonpath/runtut_inti.py', import.meta.url).pathname, '--uji'], { input: JSON.stringify(all), maxBuffer: 1e8 }));
all.forEach(([s, b], i) => { const cu = k => [...s.slice(0, k)].length, J = JSON.stringify(M.check(s, { bidang: b }).map(x => [cu(x.a), cu(x.b), x.rule, x.sev, x.fix])); ok(J === JSON.stringify(py[i]), `JS and Python differ: ${s}\n  ${J}\n  ${JSON.stringify(py[i])}`); });
console.log(`id: ${n} checks, ${bad.length} failed`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
