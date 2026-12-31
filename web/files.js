// Reads text out of .docx and plain text files, here on the device.
const LIMIT = 6e7;                                          // unpacked size of one part, against zip bombs
export async function readFile(f, note) {
  const buf = await f.arrayBuffer(); const head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(1024, buf.byteLength))); if (/%PDF-\d/.test(head)) throw Error('pdf'); if (/^\{\\rtf/.test(head)) throw Error('rtf'); const v = /\.docx$/i.test(f.name) ? await docx(buf, note) : plain(buf).replace(/\x1e/g, '-').replace(/[\x1f\x01-\x08]/g, x => x === '\x1f' ? '' : x);
  if (!v.trim()) throw Error('blank'); if (/[\0\x01-\x08\x0e-\x1f]/.test(v)) throw Error('binary'); if (v.length > 5e6) throw Error('big'); return v.replace(/\r\n?/g, '\n');
}
export function plain(buf) {
  const b = new Uint8Array(buf); if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
async function docx(buf, note) {
  const d = new DataView(buf); let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('zip');
  let p = d.getUint32(e + 16, true); const n = d.getUint16(e + 10, true), td = new TextDecoder(), part = {};
  for (let k = 0; k < n; k++) {
    if (d.getUint32(p, true) !== 0x02014b50) throw Error('zip'); const nl = d.getUint16(p + 28, true), name = td.decode(new Uint8Array(buf, p + 46, nl));
    part[name] = { method: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) }; p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  const read = async (name, plainXml) => {
    const q = part[name]; if (!q) return ''; const s = q.at + 30 + d.getUint16(q.at + 26, true) + d.getUint16(q.at + 28, true); let raw = new Blob([new Uint8Array(buf, s, q.size)]).stream();
    if (q.method === 8) raw = raw.pipeThrough(new DecompressionStream('deflate-raw')); else if (q.method) throw Error('zip');
    const rd = raw.getReader(), parts = []; let z = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; z += value.length; if (z > LIMIT) { rd.cancel(); throw Error('big'); } parts.push(value); }
    const xml = await new Blob(parts).text(); return plainXml ? xml : wordText(xml);
  };
  let main = 'word/document.xml'; const rel = await read('_rels/.rels', true); for (const m of rel.matchAll(/<Relationship\b[^>]*>/g)) if (/\/officeDocument"/.test(m[0])) { const t = /Target="\/?([^"]+)"/.exec(m[0]); if (t && part[t[1]]) main = t[1]; }
  if (!part[main]) throw Error('docx'); const body = await read(main), notes = [await read('word/footnotes.xml'), await read('word/endnotes.xml')].filter(Boolean).join('\n');
  return notes ? body + '\n\n' + note + '\n' + notes : body;
}
const GREEK = 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ', LATIN = 'abcdefghijklmnopqrstuvwxyz', SIGN = { a3: '≤', b1: '±', b3: '≥', b4: '×', b9: '≠', bb: '≈', '2d': '−' };
function symbol(c) { const h = (c.getAttribute('w:char') || '').toLowerCase().replace(/^f0/, '').replace(/^00/, ''), ch = String.fromCharCode(parseInt(h, 16) || 0); return SIGN[h] || GREEK[LATIN.indexOf(ch)] || (/[A-Z]/.test(ch) ? (GREEK[LATIN.indexOf(ch.toLowerCase())] || '').toUpperCase() : '') || '□'; }
export function wordText(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'); if (doc.querySelector('parsererror')) throw Error('xml');
  const kid = (n, k) => [...n.children].find(c => c.localName === k);
  const hidden = r => { const v = kid(r, 'rPr') && kid(kid(r, 'rPr'), 'vanish'); return v && !/^(?:0|false|off)$/.test(v.getAttribute('w:val') || ''); };
  const line = (n, a) => { for (const c of n.childNodes) { const k = c.localName;
    if (k === 't') a.push(c.textContent); else if (k === 'tab' || k === 'br' || k === 'cr') a.push(' '); else if (k === 'noBreakHyphen') a.push('-'); else if (k === 'sym') a.push(symbol(c)); else if (k === 'oMath' || k === 'object') a.push('[MATH]');
    else if (['del', 'instrText', 'pPr', 'rPr', 'Fallback', 'moveFrom', 'txbxContent'].includes(k) || (k === 'r' && hidden(c))) continue; else if (c.childNodes.length) line(c, a); } return a; };
  const cells = n => [...n.children].flatMap(x => x.localName === 'tc' ? [x] : ['trPr', 'del', 'moveFrom', 'Fallback'].includes(x.localName) ? [] : cells(x));      // a cell may sit inside sdt, customXml, ins …
  const out = [];
  const block = (n, o) => { for (const c of n.children) { const k = c.localName;
    if ((k === 'footnote' || k === 'endnote') && /separator/i.test(c.getAttribute('w:type') || '')) continue;
    if (['del', 'moveFrom', 'Fallback', 'sectPr', 'tblPr', 'trPr', 'tcPr'].includes(k)) continue;
    if (k === 'p') { const inner = []; o.push(line(c, []).join('')); for (const x of boxes(c, [])) block(x, inner); o.push(...inner); }
    else if (k === 'tr') o.push(cells(c).map(x => { const b = []; block(x, b); return b.join(' ').trim(); }).join('\t'));
    else block(c, o); } };
  const boxes = (n, a) => { for (const x of n.children) x.localName === 'txbxContent' ? a.push(x) : !['Fallback', 'del', 'moveFrom'].includes(x.localName) && !(x.localName === 'r' && hidden(x)) && boxes(x, a); return a; };      // only the outermost boxes: block() reads the inner ones
  block(doc.documentElement, out); return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
