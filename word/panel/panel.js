// The pane of Runtut in Word. It holds the list of suggestions; the C# side holds the places in the document (docs/rancangan-addin.md).
import { FIELDS } from '../../src/fields.js';
import { T } from './teks.js';
const $ = id => document.getElementById(id), host = window.chrome?.webview, MORE = 60;
let set = { bidang: 'general', ragam: '', bahasaPanel: 'id', aturanDiabaikan: [] }, dict = new Set(), style = false, limit = MORE, wordLimit = MORE;
let run = null, paras = new Map(), order = [], queue = [], busy = false, done = 0, total = 0, variety = 'us', ended = null, state = '', changed = 0, refs = new Set(), terms = new Set(), ignored = new Set(), skipped = {}, checkedAt = null, asked = null, say = '', sel = null, wantCheck = false, stale = false, docWait = 0, notes = [];
const t = (k, v = {}) => T[set.bahasaPanel][k].replace(/\{(\w)\}/g, (_, x) => v[x]), el = (tag, props = {}, ...kids) => { const { c, click, ...p } = props, e = Object.assign(document.createElement(tag), p); if (c) e.dataset.c = c; if (click) e.addEventListener('click', click); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const button = (text, click, className = '') => el('button', { type: 'button', className, click: e => { e.stopPropagation(); click(e); } }, text), num = n => n.toLocaleString(set.bahasaPanel);

// ---------------------------------------------------------------- the engine
let worker, calls = new Map(), callNo = 0, files, fails = 0, engine = 'memuat';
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
  setelan({ isi }) { const before = set; set = { ...set, ...isi }; if (!Object.hasOwn(FIELDS, set.bidang)) set.bidang = 'general'; if ((run || asked) && (before.bidang !== set.bidang || before.ragam !== set.ragam)) { stale = !!run; if (mine) { mine = false; check(); } } labels(); draw(); },
  kamus({ bagian, kata }) { if (bagian === 1) dict = new Set(); for (const w of kata) dict.add(w); tellWords(); draw(); },
  kataBerubah({ kata, ada }) { ada ? dict.add(kata) : dict.delete(kata); words(); const k = kata.toLowerCase(); if (!engine) call('words', { words: [...dict] }).catch(() => {}); for (const p of paras.values()) if (p.issues?.some(i => i.word && low(i, p) === k) || !ada && p.teks.toLowerCase().includes(k)) recheck(p); draw(); },
  keadaan(m) { const other = state !== m.keadaan; state = m.keadaan; changed = m.berubah; if (other) { say = ''; draw(); } else show(); },
  perintah({ perintah }) { if (perintah === 'periksa') check(); const c = document.querySelector('.it'); (perintah === 'fokus' && c || main()).focus(); },
  mulai(m) {
    if (m.permintaan !== asked) {        // called off; but Word has let go of the places of the last check
      send({ jenis: 'batal', run: m.run }); run = null; paras = new Map(); order = []; queue = []; ended = checkedAt = sel = null; say = ''; skipped = {}; draw(); return;
    }
    answer(m); run = m.run; total = m.jumlah; variety = m.ragam; state = m.keadaan; paras = new Map(); order = []; queue = []; done = 0; ended = null; refs = new Set(); terms = new Set(); skipped = {}; changed = 0; stale = false; checkedAt = null; sel = null; limit = wordLimit = MORE; say = ''; notes = []; draw();
  },
  paragraf(m) { if (m.run !== run || ended) return; const p = { id: m.id, hash: m.hash, teks: m.teks, ragam: m.ragam, macam: m.macam, issues: null, extra: [] }; paras.set(p.id, p); const at = order.indexOf(m.sebelum); at >= 0 ? order.splice(at + 1, 0, p.id) : order.push(p.id); queue.push(p.id); pump(); show(); },
  selesai(m) { if (m.run !== run || ended) return; ended = m; for (const [k, n] of Object.entries(m.dilewati || {})) skipped[k] = (skipped[k] || 0) + n; if (!m.lengkap && m.alasan) say = t(m.alasan); pump(); show(); },
  berubah(m) {
    if (m.run !== run) return; const p = paras.get(m.id); if (!p) return;
    if (changed && (m.hilang || p.teks !== m.teks && m.teks !== p.want)) changed--;        // it was counted; now the pane knows its text
    if (m.hilang || m.dilewati) { paras.delete(m.id); order = order.filter(x => x !== m.id); draw(); return; }
    shift(p, m.teks); p.hash = m.hash; if (p.teks !== m.teks) { p.teks = m.teks; recheck(p); } draw();
  },
  jawab(m) { answer(m); },
};
host?.addEventListener('message', e => { const m = e.data; if (m && Object.hasOwn(HEAR, m.jenis)) HEAR[m.jenis](m); });

// What was found stays in place while the paragraph is checked again; what the change touched goes.
function shift(p, now) {
  const old = p.teks; let a = 0, b = 0; while (a < old.length && a < now.length && old[a] === now[a]) a++; while (b < old.length - a && b < now.length - a && old[old.length - 1 - b] === now[now.length - 1 - b]) b++;
  const end = old.length - b, d = now.length - old.length, move = L => L && L.filter(i => { if (i.b < a) return true; if (i.a <= end) { i.a = i.b = -1; return false; } i.a += d; i.b += d; return true; });        // in place: the cards and the selection hold the same objects
  p.issues = move(p.issues); p.extra = move(p.extra);
}
function recheck(p) { p.fresh = false; if (!queue.includes(p.id)) queue.push(p.id); docWait = Date.now() + 2000; pump(); }
const busyNow = () => run != null && (!ended || !checkedAt && ended.lengkap);

async function check() {
  if (engine === 'memuat') { wantCheck = true; show(); return; } if (engine === 'mati') { fails = Math.min(fails, 2); wantCheck = true; return boot(); }
  if (busyNow() && run != null) send({ jenis: 'batal', run }); say = ''; asked = askNo + 1; show();
  const mineNo = asked, a = await ask('periksa'); if (asked !== mineNo) return; if (a?.jenis === 'mulai') return;
  if (!a) { say = t('belumJawab'); show(); return; }                  // a "mulai" that comes later is still taken, unless the author tries again
  asked = null; if (a.alasan !== 'run-lama') { state = ['sibuk', 'tanpa-dokumen', 'terproteksi'].includes(a.alasan) ? a.alasan : state; say = t(a.alasan); } show();
}
async function pump() {
  if (busy || engine) return; busy = true;
  try {
    while (queue.length) {
      const id = queue.shift(), p = paras.get(id), r = run; if (!p) continue; const text = p.teks; let a;
      try { a = await call('para', { text, field: set.bidang, dialect: variety }); } catch { if (r === run) { if (p.issues == null) done++; paras.delete(id); order = order.filter(x => x !== id); skipped.macet = (skipped.macet || 0) + 1; } if (engine !== 'mati') continue; if (fails < 3) { busy = false; return boot(); } throw 0; }
      if (r !== run || p.teks !== text) continue; if (p.issues == null) done++; if (a.skip && a.skip !== 'reference') skipped[a.skip === 'long' ? 'panjang' : a.skip] = (skipped[a.skip === 'long' ? 'panjang' : a.skip] || 0) + (p.skip ? 0 : 1); p.skip = a.skip; p.issues = a.issues || []; if (sel?.p === p) sel = { p, i: [...p.issues, ...p.extra].find(i => i.a === sel.i.a && i.rule === sel.i.rule) || sel.i }; p.fresh = true; if (queue.length % 8 === 0) draw(); else show();
    }
    if (ended?.lengkap && !queue.length && (!checkedAt || docWait)) {
      const left = docWait - Date.now(); if (checkedAt && left > 0) { setTimeout(pump, left + 20); return; }
      const r = run, L = order.map(id => paras.get(id)).filter(p => p.skip !== 'bahasa'), snap = L.map(p => p.teks); docWait = 0; show();
      const a = await call('doc', { paras: snap.map(text => ({ text })), field: set.bidang, dialect: variety }, 60000).catch(() => null); if (r === run && ended.lengkap) {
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
const main = () => $('go').hidden ? $('stop') : $('go'), same = (x, y) => x && y && x.p.id === y.p.id && x.i.a === y.i.a && x.i.rule === y.i.rule;
const SIDE = 32, can = () => state !== 'hanya-baca', quote = ({ i, p }) => { const a = Math.max(0, i.a - SIDE), b = Math.min(p.teks.length, i.b + SIDE); return [(a ? '…' : '') + p.teks.slice(a, i.a), text(i, p) || '‸', p.teks.slice(i.b, b) + (b < p.teks.length ? '…' : '')]; };
const face = x => JSON.stringify([x.p.id, x.i.rule, x.i.cat, x.i.word, quote(x), x.i.fix, x.i.idn, x.i.en, set.bahasaPanel, can()]);       // all that a card shows
// The handlers ask `e.at`: a card stays while its place in the paragraph moves.
function card(x) {
  const { i, p } = x, Q = quote(x), e = el('div', { className: 'it', c: i.cat, tabIndex: 0, click: () => pick(e.at) },
    el('b', { className: 'k' }, t(i.cat)), el('p', { className: 'q' }, Q[0], el('mark', {}, Q[1]), Q[2]), el('p', {}, set.bahasaPanel === 'id' ? i.idn : i.en),
    el('div', { className: 'row' }, ...i.fix.slice(0, 4).map(f => { const B = button(f.trim() ? f : t('hapus'), () => replace(e.at, f), 'fix'); B.disabled = !can(); B.ariaLabel = f.trim() ? `${t('ganti')}: ${f}` : t('hapus'); return B; }),
      i.word ? button(t('kamus'), () => tell(ask('tambahKata', { kata: text(e.at.i, e.at.p) })), 'quiet') : null, button(t('abaikan'), () => { ignored.add(key(e.at.i, e.at.p)); say = ''; draw(); }, 'quiet'), i.word ? null : button(t('aturan'), () => tell(ask('abaikanAturan', { aturan: i.rule })), 'quiet')));
  e.role = 'group'; e.ariaLabel = `${t(i.cat)}: ${text(i, p)}. ${t('penanda')}`;
  e.addEventListener('keydown', ev => { if (ev.target !== e && ev.key !== 'Escape') return; if (ev.key === 'Enter') { ev.preventDefault(); same(sel, e.at) ? toWord() : pick(e.at); } else if (ev.key === 'Escape') toWord(); }); return e;
}
// A card for the same place that looks the same stays the same element: a click that began on one arrives, and a screen reader is not sent back to it.
const spot = ({ i, p }) => p.id + '|' + i.a + '|' + i.rule;
function cards(box, L, most, more) {
  const old = new Map(); for (const e of box.querySelectorAll(':scope > .it')) (old.get(spot(e.at)) || old.set(spot(e.at), []).get(spot(e.at))).push(e);
  const now = L.slice(0, most).map(x => { const f = face(x), S = old.get(spot(x)), n = S ? S.findIndex(e => e.face === f) : -1, e = n < 0 ? card(x) : S.splice(n, 1)[0]; e.face = f; e.at = x; e.classList.toggle('on', !!same(sel, x)); return e; });
  for (const L of old.values()) for (const e of L) e.remove();
  let next = box.firstChild; for (const e of now) if (e === next) next = e.nextSibling; else box.insertBefore(e, next);
  let M = box.querySelector(':scope > button'); if (L.length <= most) { M?.remove(); return; }
  if (!M) box.append(M = button('', () => { const n = box.querySelectorAll(':scope > .it').length; M.more(); box.querySelectorAll(':scope > .it')[n]?.focus(); })); M.more = more; M.textContent = t('selengkapnya', { n: num(Math.min(MORE, L.length - most)) });
}
// Builds a group of buttons anew only when it shows something else; the focus goes to the button in the same place.
function group(box, shows, make, other) {
  shows = JSON.stringify(shows); if (box.shows === shows) return; box.shows = shows; const n = [...box.querySelectorAll('button')].indexOf(document.activeElement); box.replaceChildren(...make());
  if (n >= 0) { const B = box.querySelectorAll('button'); (B[Math.min(n, B.length - 1)] || other()).focus(); }
}
const toWord = () => ask('keWord'), tell = async q => { const a = await q; say = a ? a.berhasil ? '' : a.alasan === 'run-lama' ? '' : t(a.alasan) : t('belumJawab'); show(); return a; };
// The list is drawn anew after every change; the focus stays on the same suggestion, or goes to the one that takes its place.
function keep(f) { const L = [...document.querySelectorAll('.it')], at = document.activeElement?.closest?.('.it'), n = L.indexOf(at), was = at?.at, inner = at && document.activeElement !== at ? [...at.querySelectorAll('button')].indexOf(document.activeElement) : -1; f(); if (n < 0 || at.contains(document.activeElement)) return; const N = [...document.querySelectorAll('.it')], e = N.find(x => same(x.at, was)), g = e || N[Math.min(n, N.length - 1)]; (e && inner >= 0 && e.querySelectorAll('button')[inner] || g || main()).focus({ preventScroll: !!e }); }
async function pick(x) { sel = x; draw(); const { i, p } = x; await tell(ask('pilih', { run, id: p.id, hash: p.hash, awal: i.a, akhir: i.b })); }
async function replace(x, f) {
  const { i, p } = x, r = run; if (x.wait || p.wait) return; p.wait = true; const old = text(i, p), was = p.teks, want = p.want = was.slice(0, i.a) + f + was.slice(i.b); say = '';
  let a = await ask('ganti', { waktu: Date.now(), run, id: p.id, hash: p.hash, awal: i.a, akhir: i.b, lama: old, baru: f });
  if (a) say = a.berhasil ? t('diganti') : a.alasan === 'run-lama' ? '' : t(a.alasan);
  else { say = t('menunggu'); show(); a = await ask('bacaUlang', { run: r, id: p.id }); say = !a ? t('takJawab') : p.teks === want ? t('diganti') : p.teks === was ? t('gagal') : t('berubah'); }
  p.wait = false; p.want = null; draw();
}
function show() {
  const reading = busyNow() && !engine, at = document.activeElement; $('go').textContent = t(run ? 'lagi' : 'periksa'); $('stop').textContent = t('batal'); $('go').hidden = reading; $('stop').hidden = !reading; if (at === $(reading ? 'go' : 'stop')) main().focus(); const s = counted, v = { n: num(done), m: num(total), s: num(s), t: checkedAt?.toLocaleTimeString(set.bahasaPanel, { hour: '2-digit', minute: '2-digit' }) };
  let line = engine === 'mati' ? t(fails > 2 ? 'mesin3' : 'mesin') : engine === 'memuat' ? t('memuat') : say && !reading ? say : run == null ? (state ? t(state === 'hanya-baca' ? 'bacaSaja' : state) : t('belum')) : !ended || queue.length && !checkedAt ? t('membaca', v) : !ended.lengkap ? t('berhenti', v) : !checkedAt ? t('dokumen') : stale ? t('belum') : t(s ? 'selesai' : 'bersih', v);
  if (checkedAt && changed && !stale) line += ' ' + t('berubahN', { n: num(changed) }); const S = $('status'), now = Date.now(); if (S.textContent !== line && (!reading || now - (S.at || 0) > 5000 || !S.textContent.includes('…'))) { S.textContent = line; S.at = now; }
}
let counted = 0, drawing = 0;
function draw() { cancelAnimationFrame(drawing); const [L, S] = found(); counted = L.length; keep(() => keepDraw(L, S)); show(); }
function keepDraw(L, S) {
  cards($('list'), L, limit, () => { limit += MORE; draw(); });
  const Q = $('spell'); Q.hidden = !S.length; Q.firstElementChild.textContent = t('ejaan', { n: num(S.length) }); cards(Q.lastElementChild, Q.open ? S : [], wordLimit, () => { wordLimit += MORE; draw(); });
  const N = []; if (checkedAt && ended.ragam && ended.ragam !== variety) N.push(el('div', { className: 'note' }, el('p', {}, t('ragamLain', { r: t(ended.ragam) })), button(t('periksaRagam', { r: t(ended.ragam) }), () => { mine = true; tell(ask('ubahSetelan', { kunci: 'ragam', nilai: ended.ragam })); })));
  if (checkedAt && ended.bukanInggris && !marked) N.push(el('div', { className: 'note' }, el('p', {}, t(sure ? 'yakin' : 'bukan', { n: num(ended.bukanInggris) })), ...(sure ? [el('div', { className: 'row' }, button(t('ya'), async () => { sure = false; say = t('menandai'); show(); const a = await ask('tandaiInggris', { ragam: variety, lingkup: 'semua' }, 60000); marked = !!a?.berhasil; say = a ? a.berhasil ? t('ditandai') : t(a.alasan) : t('belumJawab'); draw(); }), button(t('tidak'), () => { sure = false; draw(); }))] : [button(t('tandai'), () => { sure = true; draw(); })])));
  if (state === 'hanya-baca') N.push(el('div', { className: 'note' }, el('p', {}, t('bacaSaja')))); for (const e of N) for (const B of e.querySelectorAll('button')) B.ariaDescription = e.querySelector('p').textContent;
  group($('notes'), N.map(e => e.textContent), () => N, main);
  const lost = Object.entries(skipped).filter(([, n]) => n).map(([k, n]) => t('s_' + k, { n: num(n) })); $('left').textContent = checkedAt ? (lost.length ? t('lewat', { l: lost.join(', ') }) + ' ' : '') + t('s_tetap') : '';
}
let sure = false, marked = false, mine = false;

// ---------------------------------------------------------------- settings
function labels() {
  document.documentElement.lang = set.bahasaPanel; for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t); $('set').firstElementChild.textContent = t('setelan'); $('find').ariaLabel = t('cari'); $('find').placeholder = t('cari');
  $('field').replaceChildren(...Object.entries(FIELDS).map(([k, f]) => el('option', { value: k }, set.bahasaPanel === 'id' ? f.idn : f.en))); $('field').value = set.bidang; $('variety').replaceChildren(...['', 'us', 'gb'].map(k => el('option', { value: k }, t(k || 'ikut')))); $('variety').value = set.ragam; $('lang').value = set.bahasaPanel;
  group($('rules'), [set.bahasaPanel, set.aturanDiabaikan], () => (set.aturanDiabaikan.length ? set.aturanDiabaikan.map(r => el('li', {}, el('span', {}, r), button(t('pulihkan'), () => tell(ask('pulihkanAturan', { aturan: r }))))) : [el('li', {}, t('kosong'))]), () => $('set').firstElementChild); words();
}
function words() { const q = $('find').value.toLowerCase(), L = [...dict].filter(w => w.toLowerCase().includes(q)).slice(0, 50); group($('words'), [set.bahasaPanel, L], () => (L.length ? L.map(w => el('li', {}, el('span', {}, w), button(t('keluarkan'), () => tell(ask('hapusKata', { kata: w }))))) : [el('li', {}, t('kosong'))]), () => $('set').firstElementChild); $('find').hidden = dict.size < 10; }
const change = (id, kunci) => { $(id).onchange = async e => { mine = kunci !== 'bahasaPanel' && (run != null || asked != null); const a = await tell(ask('ubahSetelan', { kunci, nilai: e.target.value })); if (!a?.berhasil) { mine = false; labels(); } }; };
change('field', 'bidang'); change('variety', 'ragam'); change('lang', 'bahasaPanel'); $('style').onchange = e => { style = e.target.checked; draw(); }; $('find').oninput = words; $('spell').addEventListener('toggle', () => draw()); $('set').addEventListener('toggle', words);
let begun = 0; $('go').onclick = () => { begun = Date.now(); check(); };
$('stop').onclick = () => { if (Date.now() - begun < 500) return;        // the second half of a double click on Check
  send({ jenis: 'batal', run }); asked = null; wantCheck = false; queue = []; ended = { ...ended, lengkap: false }; draw(); $('go').focus(); };
// A key that is held down presses once.
document.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button, .it')) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !e.target.closest?.('.it')) toWord(); });
labels(); draw(); boot(); send({ jenis: 'siap' });
