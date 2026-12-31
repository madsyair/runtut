// One paragraph, and a whole document given as paragraphs, for the two word processors: the LibreOffice extension (libreoffice/mesin.mjs) and the pane in Word (word/pekerja.js).
import { FIELDS } from './fields.js';
import { repeated } from './engine.js';
export const LIMIT = 10000;
// LibreOffice hands over note anchors and fields as one placeholder character each; Word's pane writes U+FFFC for what is no text. Anchors are taken out, fields (a page number, "Table 3") read as a figure.
export function tidy(text, notes, fields) {
  const cut = new Set(notes), num = new Set(fields); let out = ''; const at = [];
  for (let i = 0; i < text.length; i++) { if (cut.has(i) || (text[i] === '\u200b' && !num.has(i)) || text[i] === '\u2060' || text[i] === '\ufffc') continue; at.push(i); out += num.has(i) ? '1' : text[i] === '\n' ? ' ' : text[i]; }
  const gaps = [...out.matchAll(/(?<![.!?:]) {2,}(?=\S)|(?<=\S) (?=[.,;)])/g)].map(m => [m.index, m.index + m[0].length]);      // a formula set in the line leaves nothing but its spaces
  at.push(text.length); return { out, at, ok: i => !gaps.some(([a, b]) => i.start <= b && i.end >= a) };
}
const REF = /^(?:\[\d+\]|\d+[.)])?\s*(?!(?:The|This|These|In|A|An|Table|Figure|Class|Our|We|It|For|As|At|On|By|From|Between|During|All|Each|Both|Section|Chapter|Grade|Model|Group|Type|Phase|Since|When|While|If|Although|Because|After|Before|Under|With|Without|Until|Given|Despite|Both|Many|Most|Some|Several|Global|Total|Student)\s)(?:[A-Z][\p{L}’'-]+(?: [A-Z][\p{L}’'-]+)?,? (?:[A-Z]\.(?! ?[a-z])|[A-Z]{1,3}\b(?=[,.]|\s?(?:\(|&|and [A-Z]|et al|(?:19|20)\d\d|[A-Z][\p{L}’'-]+ [A-Z]{1,3}\b)))|[^.]{3,120}\. (?=\((?:19|20)\d\d)).{0,400}\b(?:19|20)\d\d[a-z]?\b/u, REF2 = /doi|https?:|\bpp?\. ?\d|\d ?\(\d+\)|\d+[–-]\d+|\bPress\b|\bvol\b|\bPenerbit\b/i;
// An entry begins with names, initials and the small words of names; a lower-case word of another kind before the first full stop means that this is a sentence. One that opens with a connective is no entry either.
const PROSE = /^(?:Following|Using|Unlike|Like|Based on|Compared with|However|Moreover|Furthermore|Recently|Therefore|Thus|Hence|Meanwhile|Similarly|Additionally|Consequently|Nevertheless|In addition|For example|In contrast|Finally|First|Second|Third|Later|Now|Today)\b,?\s/, NAMES = new Set('and et al van von de der den del della di da dos du la le el al bin ibn ter ten eds ed dan dkk of for the on in'.split(' '));
// The entry up to the end of the list of authors: initials are no sentence ends, but the last one before a title is.
const head = t => { const s = t.slice(0, 400), m = /^(?:\[\d+\]|\d+[.)])?\s*(?:[A-Z][\p{L}’'-]+,? (?:[A-Z](?![\p{L}’'-])\.? ?){1,3}(?:,|&|and|\s)*)+(?<=\.\s)(?=\p{Lu})/u.exec(s); return m ? m[0] : s.replace(/\b[A-Z]\.\s?/g, '').split(/\.\s/)[0]; };
export const reference = t => REF.test(t) && REF2.test(t) && !PROSE.test(t) && !(head(t).replace(/\((?:19|20)\d\d.*$/s, '').match(/(?<![\p{L}’'-])\p{Ll}[\p{L}’'-]+/gu) || []).some(w => !NAMES.has(w));
const back = (i, at) => { const start = at[i.start], end = i.end > i.start ? at[i.end - 1] + 1 : at[i.end]; return { a: start, b: end, rule: i.rule, cat: i.cat, sev: i.sev, fix: i.fix.slice(0, 5), word: !!i.word, info: !!i.info, en: i.en, idn: i.idn }; };
export async function paragraph(eng, { text, notes = [], fields = [], field, dialect: d }) {
  if (text.length > LIMIT) return { skip: 'long' };
  const { out, at, ok } = tidy(text, notes, fields); if (reference(out)) return { skip: 'reference', issues: [] };
  const r = await eng.check(out, { field, dialect: d, latex: false });
  return { issues: r.issues.filter(i => !i.doc && ok(i)).map(i => back(i, at)) };
}
// The whole document: only what a single paragraph cannot show. Answers per paragraph: extra findings, repeated unknown words, the reference list.
export async function whole(eng, { paras, field, dialect: d }) {
  const T = paras.map(p => p.text.length > LIMIT ? { out: '', at: [0] } : tidy(p.text, p.notes || [], p.fields || [])), from = []; let all = ''; for (const t of T) { from.push(all.length); all += t.out + '\n'; }
  const r = await eng.check(all, { field, dialect: d, latex: false }), res = paras.map(() => []), refs = [];
  const find = x => { let a = 0, b = from.length - 1; while (a < b) { const m = (a + b + 1) >> 1; from[m] <= x ? a = m : b = m - 1; } return a; };
  for (const i of r.issues) if (i.doc) { const n = find(i.start), o = from[n]; if (i.end - o <= T[n].out.length) res[n].push(back({ ...i, start: i.start - o, end: i.end - o }, T[n].at)); }
  for (let n = 0; n < from.length; n++) if (r.lists.some(([a, b]) => from[n] >= a && from[n] < b)) refs.push(n);
  const each = []; for (const n in T) if (!refs.includes(+n) && T[n].out) each.push(...(await eng.paragraph(T[n].out, false, Object.hasOwn(FIELDS, field) ? FIELDS[field] : FIELDS.general)).issues);
  return { issues: res, refs, terms: [...repeated(each)], long: paras.filter(p => p.text.length > LIMIT).length, words: r.stats?.words ?? 0 };
}
