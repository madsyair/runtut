// The pane of Runtut in Word. It holds the list of suggestions; the C# side holds the places in the document (docs/rancangan-addin.md).
import { FIELDS } from '../../src/fields.js';
import { T } from './teks.js';
const $ = id => document.getElementById(id), host = window.chrome?.webview, MORE = 60;
let set = { bidang: 'general', ragam: '', bahasaPanel: 'id', aturanDiabaikan: [] }, dict = new Set(), style = false, limit = MORE;
let run = null, paras = new Map(), order = [], queue = [], busy = false, done = 0, total = 0, variety = 'us', ended = null, state = '', changed = 0, refs = new Set(), terms = new Set(), ignored = new Set(), skipped = {}, checkedAt = null, asked = null, say = '', sel = null, wantCheck = false, stale = false, docWait = 0, notes = [];
const t = (k, v = {}) => T[set.bahasaPanel][k].replace(/\{(\w)\}/g, (_, x) => v[x]), el = (tag, props = {}, ...kids) => { const { c, click, ...p } = props, e = Object.assign(document.createElement(tag), p); if (c) e.dataset.c = c; if (click) e.addEventListener('click', click); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const button = (text, click, className = '') => el('button', { type: 'button', className, click: e => { e.stopPropagation(); click(e); } }, text), num = n => n.toLocaleString(set.bahasaPanel);

// ---------------------------------------------------------------- the engine
let worker, calls = new Map(), callNo = 0, files, fails = 0, engine = 'memuat', dialogue = 0;
const buf = async f => (await fetch(f)).arrayBuffer(), str = async f => (await fetch(f)).text();
async function boot() {
  engine = 'memuat'; show();
  try {
    if (!files) { const [code, wasm, aff, dic] = await Promise.all([str('pekerja.js'), buf('harper.wasm'), str('en-aff.txt'), str('en-dic.txt')]); files = { url: URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), arg: { wasm, aff, dic } }; }
    worker = new Worker(files.url); worker.onmessage = e => { const c = calls.get(e.data.id); if (!c) return; calls.delete(e.data.id); clearTimeout(c.timer); e.data.err ? c.no(Error('engine')) : c.yes(e.data.ok); }; worker.onerror = e => { e.preventDefault(); dead(); };
    await call('init', files.arg, 60000); await call('words', { words: [...dict] }); engine = ''; show(); if (wantCheck) { wantCheck = false; check(); } else pump();
  } catch { dead(); }
}
function call(fn, arg, wait = 25000) { return new Promise((yes, no) => { const id = ++callNo; calls.set(id, { yes, no, timer: setTimeout(() => { dead(); }, wait) }); worker.postMessage({ id, fn, arg }); }); }
function dead() { if (engine === 'mati') return; engine = 'mati'; fails++; worker?.terminate(); for (const c of calls.values()) { clearTimeout(c.timer); c.no(Error('dead')); } calls.clear(); show(); }

// ---------------------------------------------------------------- Word
let asks = new Map(), askNo = 0;
const send = m => host.postMessage(m);
function ask(jenis, rest = {}, wait = 10000) {                 // resolves with the answer, or null after `wait`; a late answer goes to `late`
  return new Promise(yes => { const permintaan = ++askNo; asks.set(permintaan, { yes, timer: setTimeout(() => { asks.delete(permintaan); yes(null); }, wait) }); send({ jenis, permintaan, ...rest }); });
}
const answer = m => { const a = asks.get(m.permintaan); if (!a) return false; asks.delete(m.permintaan); clearTimeout(a.timer); a.yes(m); return true; };
const HEAR = {
  setelan({ isi }) { const before = set; set = { ...set, ...isi }; if (!Object.hasOwn(FIELDS, set.bidang)) set.bidang = 'general'; if (run && (before.bidang !== set.bidang || before.ragam !== set.ragam)) { stale = true; if (mine) { mine = false; check(); } } labels(); draw(); },
  kamus({ bagian, kata }) { if (bagian === 1) dict = new Set(); for (const w of kata) dict.add(w); tellWords(); draw(); },
  kataBerubah({ kata, ada }) { ada ? dict.add(kata) : dict.delete(kata); tellWords(); for (const p of paras.values()) if (p.issues?.some(i => i.word && low(i, p) === kata.toLowerCase()) || !ada && p.teks.includes(kata)) recheck(p); draw(); },
  keadaan(m) { state = m.keadaan; changed = m.berubah; if (changed || state) say = ''; show(); },
  perintah({ perintah }) { if (perintah === 'periksa') check(); const c = document.querySelector('.it'); (perintah === 'fokus' && c || (busyNow() ? $('stop') : $('go'))).focus(); },
  mulai(m) {
    if (m.permintaan !== asked) { send({ jenis: 'batal', run: m.run }); return; }
    answer(m); run = m.run; total = m.jumlah; variety = m.ragam; state = m.keadaan; paras = new Map(); order = []; queue = []; done = 0; ended = null; refs = new Set(); terms = new Set(); skipped = {}; changed = 0; stale = false; checkedAt = null; sel = null; limit = MORE; say = ''; notes = []; draw();
  },
  paragraf(m) { if (m.run !== run) return; const p = { id: m.id, hash: m.hash, teks: m.teks, ragam: m.ragam, macam: m.macam, issues: null, extra: [] }; paras.set(p.id, p); const at = order.indexOf(m.sebelum); at >= 0 ? order.splice(at + 1, 0, p.id) : order.push(p.id); queue.push(p.id); pump(); show(); },
  selesai(m) { if (m.run !== run) return; ended = m; for (const [k, n] of Object.entries(m.dilewati || {})) skipped[k] = (skipped[k] || 0) + n; if (!m.lengkap && m.alasan) say = t(m.alasan); pump(); show(); },
  berubah(m) {
    if (m.run !== run) return; const p = paras.get(m.id); if (!p) return;
    if (m.hilang || m.dilewati) { paras.delete(m.id); order = order.filter(x => x !== m.id); draw(); return; }
    shift(p, m.teks); p.hash = m.hash; if (p.teks !== m.teks) { p.teks = m.teks; recheck(p); } draw();
  },
  jawab(m) { answer(m); },
};
host?.addEventListener('message', e => { const m = e.data; if (m && Object.hasOwn(HEAR, m.jenis)) HEAR[m.jenis](m); });

// What was found stays in place while the paragraph is checked again; what the change touched goes.
function shift(p, now) {
  const old = p.teks; let a = 0, b = 0; while (a < old.length && a < now.length && old[a] === now[a]) a++; while (b < old.length - a && b < now.length - a && old[old.length - 1 - b] === now[now.length - 1 - b]) b++;
  const end = old.length - b, d = now.length - old.length, move = L => L && L.filter(i => i.b < a || i.a > end || i.b === a && i.a < a && false).map(i => i.a > end ? { ...i, a: i.a + d, b: i.b + d } : i);
  p.issues = move(p.issues); p.extra = move(p.extra);
}
function recheck(p) { p.fresh = false; if (!queue.includes(p.id)) queue.push(p.id); docWait = Date.now() + 2000; pump(); }
const busyNow = () => run != null && (!ended || !checkedAt && ended.lengkap);

async function check() {
  if (engine === 'memuat') { wantCheck = true; show(); return; } if (engine === 'mati') { if (fails > 2) return; wantCheck = true; return boot(); }
  if (busyNow() && run != null) send({ jenis: 'batal', run }); say = ''; asked = askNo + 1; dialogue = asked; show();
  const a = await ask('periksa'); if (asked !== dialogue) return; if (a?.jenis === 'mulai') return;
  if (!a) { say = t('belumJawab'); show(); return; }                  // a "mulai" that comes later is still taken, unless the author tries again
  asked = null; if (a.alasan !== 'run-lama') { state = ['sibuk', 'tanpa-dokumen', 'terproteksi'].includes(a.alasan) ? a.alasan : state; say = t(a.alasan); } show();
}
async function pump() {
  if (busy || engine) return; busy = true;
  try {
    while (queue.length) {
      const id = queue.shift(), p = paras.get(id), r = run; if (!p) continue; const text = p.teks; let a;
      try { a = await call('para', { text, field: set.bidang, dialect: variety }); } catch { if (r === run) { paras.delete(id); order = order.filter(x => x !== id); skipped.macet = (skipped.macet || 0) + 1; } if (fails < 3 && engine === 'mati') { busy = false; return boot(); } throw 0; }
      if (r !== run || p.teks !== text) continue; if (p.issues == null) done++; if (a.skip && a.skip !== 'reference') skipped[a.skip === 'long' ? 'panjang' : a.skip] = (skipped[a.skip === 'long' ? 'panjang' : a.skip] || 0) + (p.skip ? 0 : 1); p.skip = a.skip; p.issues = a.issues || []; p.fresh = true; if (queue.length % 8 === 0) draw(); else show();
    }
    if (ended?.lengkap && !queue.length && (!checkedAt || docWait)) {
      const left = docWait - Date.now(); if (checkedAt && left > 0) { setTimeout(pump, left + 20); return; }
      const r = run, L = order.map(id => paras.get(id)).filter(p => p.skip !== 'bahasa'), snap = L.map(p => p.teks); docWait = 0; show();
      const a = await call('doc', { paras: snap.map(text => ({ text })), field: set.bidang, dialect: variety }, 60000).catch(() => null); if (r === run) {
        if (a) { refs = new Set(a.refs.map(n => L[n].id)); terms = new Set(a.terms); L.forEach((p, n) => { p.extra = p.teks === snap[n] ? a.issues[n] : []; }); }
        checkedAt = new Date(); draw();
      } else if (engine === 'mati' && fails < 3) { busy = false; return boot(); }
    }
  } catch { /* the state of the engine is shown */ } finally { busy = false; }
  if (queue.length && !engine) pump(); else draw();
}
let telling = 0; function tellWords() { clearTimeout(telling); telling = setTimeout(() => { if (!engine) call('words', { words: [...dict] }).then(() => pump(), () => {}); }, 50); }

// ---------------------------------------------------------------- the list
const text = (i, p) => p.teks.slice(i.a, i.b), low = (i, p) => text(i, p).toLowerCase(), key = (i, p) => i.rule + '|' + p.teks.slice(Math.max(0, i.a - 20), i.b + 20);
function found() {
  const L = [], S = []; for (const id of order) { const p = paras.get(id); if (!p.issues || refs.has(id)) continue; const hid = i => set.aturanDiabaikan.includes(i.rule) || i.sev < 2 && !style && !i.word || ignored.has(key(i, p)), X = p.extra.filter(i => !hid(i));
    for (const i of [...X, ...p.issues.filter(i => !hid(i) && !X.some(x => i.a < x.b && i.b > x.a))].sort((x, y) => x.a - y.a)) { if (i.word && (terms.has(low(i, p)) || dict.has(text(i, p)))) continue; (i.word ? S : L).push({ i, p }); } } return [L, S];
}
const same = (x, y) => x && y && x.p.id === y.p.id && x.i.a === y.i.a && x.i.rule === y.i.rule;
function card(x) {
  const { i, p } = x, can = state !== 'hanya-baca', a = Math.max(0, i.a - 32), b = Math.min(p.teks.length, i.b + 32), e = el('div', { className: 'it' + (same(sel, x) ? ' on' : ''), c: i.cat, tabIndex: 0, click: () => pick(x) },
    el('b', { className: 'k' }, t(i.cat)), el('p', { className: 'q' }, (a ? '…' : '') + p.teks.slice(a, i.a), el('mark', {}, text(i, p) || '‸'), p.teks.slice(i.b, b) + (b < p.teks.length ? '…' : '')), el('p', {}, set.bahasaPanel === 'id' ? i.idn : i.en),
    el('div', { className: 'row' }, ...i.fix.slice(0, 4).map(f => { const B = button(f.trim() ? f : t('hapus'), () => replace(x, f), 'fix'); B.disabled = !can || !!x.wait; B.ariaLabel = f.trim() ? `${t('ganti')}: ${f}` : t('hapus'); return B; }),
      i.word ? button(t('kamus'), () => tell(ask('tambahKata', { kata: text(i, p) })), 'quiet') : null, button(t('abaikan'), () => { ignored.add(key(i, p)); say = ''; draw(); }, 'quiet'), i.word ? null : button(t('aturan'), () => tell(ask('abaikanAturan', { aturan: i.rule })), 'quiet')));
  e.role = 'group'; e.ariaLabel = `${t(i.cat)}: ${text(i, p)}. ${t('penanda')}`; e.at = x;
  e.addEventListener('keydown', ev => { if (ev.target !== e && ev.key !== 'Escape') return; if (ev.key === 'Enter') { ev.preventDefault(); same(sel, x) ? toWord() : pick(x); } else if (ev.key === 'Escape') toWord(); }); return e;
}
const toWord = () => ask('keWord'), tell = async q => { const a = await q; say = a ? a.berhasil ? '' : a.alasan === 'run-lama' ? '' : t(a.alasan) : t('belumJawab'); show(); return a; };
// The list is drawn anew after every change; the focus stays on the same suggestion, or goes to the one that takes its place.
function keep(f) { const L = [...document.querySelectorAll('.it')], at = document.activeElement?.closest?.('.it'), n = L.indexOf(at), was = at?.at, inner = at && document.activeElement !== at ? [...at.querySelectorAll('button')].indexOf(document.activeElement) : -1; f(); if (n < 0) return; const N = [...document.querySelectorAll('.it')], e = N.find(x => same(x.at, was)), g = e || N[Math.min(n, N.length - 1)]; (e && inner >= 0 && e.querySelectorAll('button')[inner] || g || $('go')).focus({ preventScroll: !!e }); }
async function pick(x) { sel = x; draw(); const { i, p } = x; await tell(ask('pilih', { run, id: p.id, hash: p.hash, awal: i.a, akhir: i.b })); }
async function replace(x, f) {
  const { i, p } = x, r = run; if (x.wait || p.wait) return; p.wait = true; const old = text(i, p), was = p.teks, want = was.slice(0, i.a) + f + was.slice(i.b); say = '';
  let a = await ask('ganti', { waktu: Date.now(), run, id: p.id, hash: p.hash, awal: i.a, akhir: i.b, lama: old, baru: f });
  if (a) say = a.berhasil ? t('diganti') : a.alasan === 'run-lama' ? '' : t(a.alasan);
  else { say = t('menunggu'); show(); a = await ask('bacaUlang', { run: r, id: p.id }); say = !a ? t('takJawab') : p.teks === want ? t('diganti') : p.teks === was ? t('gagal') : t('berubah'); }
  p.wait = false; draw();
}
function show() {
  const reading = busyNow() && !engine; $('go').textContent = t(run ? 'lagi' : 'periksa'); $('go').disabled = engine === 'memuat' && wantCheck || engine === 'mati' && fails > 2; $('stop').textContent = t('batal'); $('go').hidden = reading; $('stop').hidden = !reading; const s = counted, v = { n: num(done), m: num(total), s: num(s), t: checkedAt?.toLocaleTimeString(set.bahasaPanel, { hour: '2-digit', minute: '2-digit' }) };
  let line = engine === 'mati' ? t(fails > 2 ? 'mesin3' : 'mesin') : engine === 'memuat' ? t('memuat') : say && !reading ? say : run == null ? (state ? t(state === 'hanya-baca' ? 'bacaSaja' : state) : t('belum')) : !ended || queue.length && !checkedAt ? t('membaca', v) : !ended.lengkap ? t('berhenti', v) : !checkedAt ? t('dokumen') : stale ? t('belum') : t(s ? 'selesai' : 'bersih', v);
  if (checkedAt && changed && !say && !stale) line += ' ' + t('berubahN', { n: num(changed) }); const S = $('status'), now = Date.now(); if (S.textContent !== line && (!reading || now - (S.at || 0) > 5000 || !S.textContent.includes('…'))) { S.textContent = line; S.at = now; }
}
let counted = 0, drawing = 0;
function draw() { cancelAnimationFrame(drawing); const [L, S] = found(); counted = L.length; keep(() => keepDraw(L, S)); show(); }
function keepDraw(L, S) {
  const box = $('list'); box.replaceChildren(...L.slice(0, limit).map(card)); if (L.length > limit) box.append(button(t('selengkapnya', { n: num(Math.min(MORE, L.length - limit)) }), () => { limit += MORE; draw(); }));
  const Q = $('spell'); Q.hidden = !S.length; Q.firstElementChild.textContent = t('ejaan', { n: num(S.length) }); Q.lastElementChild.replaceChildren(...(Q.open ? S.slice(0, 200) : []).map(card));
  const N = []; if (checkedAt && ended.ragam && ended.ragam !== variety) N.push(el('div', { className: 'note' }, el('p', {}, t('ragamLain', { r: t(ended.ragam) })), button(t('periksaRagam', { r: t(ended.ragam) }), () => { mine = true; tell(ask('ubahSetelan', { kunci: 'ragam', nilai: ended.ragam })); })));
  if (checkedAt && ended.bukanInggris && !marked) N.push(el('div', { className: 'note' }, el('p', {}, t(sure ? 'yakin' : 'bukan', { n: num(ended.bukanInggris) })), ...(sure ? [el('div', { className: 'row' }, button(t('ya'), async () => { sure = false; say = t('menandai'); show(); const a = await ask('tandaiInggris', { ragam: variety, lingkup: 'semua' }, 60000); marked = !!a?.berhasil; say = a ? a.berhasil ? t('ditandai') : t(a.alasan) : t('belumJawab'); draw(); }), button(t('tidak'), () => { sure = false; draw(); }))] : [button(t('tandai'), () => { sure = true; draw(); })])));
  if (state === 'hanya-baca') N.push(el('div', { className: 'note' }, el('p', {}, t('bacaSaja')))); $('notes').replaceChildren(...N);
  const lost = Object.entries(skipped).filter(([, n]) => n).map(([k, n]) => t('s_' + k, { n: num(n) })); $('left').textContent = checkedAt ? (lost.length ? t('lewat', { l: lost.join(', ') }) + ' ' : '') + t('s_tetap') : '';
}
let sure = false, marked = false, mine = false;

// ---------------------------------------------------------------- settings
function labels() {
  document.documentElement.lang = set.bahasaPanel; for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t); $('set').firstElementChild.textContent = t('setelan'); $('find').ariaLabel = t('cari'); $('find').placeholder = t('cari');
  $('field').replaceChildren(...Object.entries(FIELDS).map(([k, f]) => el('option', { value: k }, set.bahasaPanel === 'id' ? f.idn : f.en))); $('field').value = set.bidang; $('variety').replaceChildren(...['', 'us', 'gb'].map(k => el('option', { value: k }, t(k || 'ikut')))); $('variety').value = set.ragam; $('lang').value = set.bahasaPanel;
  $('rules').replaceChildren(...(set.aturanDiabaikan.length ? set.aturanDiabaikan.map(r => el('li', {}, el('span', {}, r), button(t('pulihkan'), () => tell(ask('pulihkanAturan', { aturan: r }))))) : [el('li', {}, t('kosong'))])); words();
}
function words() { const q = $('find').value.toLowerCase(), L = [...dict].filter(w => w.toLowerCase().includes(q)).slice(0, 50); $('words').replaceChildren(...(L.length ? L.map(w => el('li', {}, el('span', {}, w), button(t('keluarkan'), () => tell(ask('hapusKata', { kata: w }))))) : [el('li', {}, t('kosong'))])); $('find').hidden = dict.size < 10; }
const change = (id, kunci) => { $(id).onchange = async e => { mine = kunci !== 'bahasaPanel' && run != null; const a = await tell(ask('ubahSetelan', { kunci, nilai: e.target.value })); if (!a?.berhasil) { mine = false; labels(); } }; };
change('field', 'bidang'); change('variety', 'ragam'); change('lang', 'bahasaPanel'); $('style').onchange = e => { style = e.target.checked; draw(); }; $('find').oninput = words; $('spell').addEventListener('toggle', () => draw()); $('set').addEventListener('toggle', words);
$('go').onclick = check; $('stop').onclick = () => { send({ jenis: 'batal', run }); if (ended) { queue = []; ended = { ...ended, lengkap: false }; draw(); } $('go').hidden = false; $('go').focus(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !e.target.closest?.('.it')) toWord(); });
labels(); draw(); boot(); send({ jenis: 'siap' });
