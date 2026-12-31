// The Runtut engine as a small process beside LibreOffice: one JSON request per line on stdin, one JSON answer per line on stdout.
// It opens no connection and writes no file. Errors come back as a code, never with the text of the manuscript.
import fs from 'fs'; import readline from 'readline'; import * as H from 'harper.js'; import nspell from 'nspell'; import { FIELDS } from '../src/fields.js'; import { Engine, repeated } from '../src/engine.js';
const R = f => fs.readFileSync(new URL(f, import.meta.url)), LIMIT = 10000;
process.on('uncaughtException', () => process.exit(3)); process.on('unhandledRejection', () => process.exit(3));

const wasm = R('harper.wasm'); globalThis.fetch = async () => new Response(wasm, { headers: { 'content-type': 'application/wasm' } });      // Harper asks for its own file through fetch; nothing else is ever fetched
const linter = new H.LocalLinter({ binary: H.createBinaryModuleFromUrl('https://local.invalid/harper.wasm', 'full'), dialect: 0 }); await linter.setup();
const sp = nspell(R('en-aff.txt'), R('en-dic.txt')), eng = new Engine(linter, w => sp.correct(w)); await eng.init(); await linter.organizedLints('We has data.', { language: 'plaintext' });
let dialect = 'us'; const own = f => Object.hasOwn(FIELDS, f) ? FIELDS[f] : FIELDS.general;

// LibreOffice hands over note anchors and fields as one placeholder character each. Anchors are taken out, fields (a page number, "Table 3") read as a figure.
function tidy(text, notes, fields) {
  const cut = new Set(notes), num = new Set(fields); let out = ''; const at = [];
  for (let i = 0; i < text.length; i++) { if (cut.has(i) || (text[i] === '\u200b' && !num.has(i)) || text[i] === '\u2060') continue; at.push(i); out += num.has(i) ? '1' : text[i] === '\n' ? ' ' : text[i]; }
  const gaps = [...out.matchAll(/(?<![.!?:]) {2,}(?=\S)|(?<=\S) (?=[.,;)])/g)].map(m => [m.index, m.index + m[0].length]);      // a formula set in the line leaves nothing but its spaces
  at.push(text.length); return { out, at, ok: i => !gaps.some(([a, b]) => i.start <= b && i.end >= a) };
}
const REF = /^(?:\[\d+\]|\d+[.)])?\s*(?!(?:The|This|These|In|A|An|Table|Figure|Class|Our|We|It|For|As|At|On|By|From|Between|During|All|Each|Both|Section|Chapter|Grade|Model|Group|Type|Phase|Since|When|While|If|Although|Because|After|Before|Under|With|Without|Until|Given|Despite|Both|Many|Most|Some|Several|Global|Total|Student)\s)(?:[A-Z][\p{L}’'-]+(?: [A-Z][\p{L}’'-]+)?,? (?:[A-Z]\.(?! ?[a-z])|[A-Z]{1,3}\b(?=[,.]|\s?(?:\(|&|and [A-Z]|et al|(?:19|20)\d\d|[A-Z][\p{L}’'-]+ [A-Z]{1,3}\b)))|[^.]{3,120}\. (?=\((?:19|20)\d\d)).{0,400}\b(?:19|20)\d\d[a-z]?\b/u, REF2 = /doi|https?:|\bpp?\. ?\d|\d ?\(\d+\)|\d+[–-]\d+|\bPress\b|\bvol\b|\bPenerbit\b/i;
// A sentence with a finite verb before its first full stop, or one that opens with a connective, is text and no entry.
const PROSE = /^(?:Following|Using|Unlike|Like|Based on|Compared with|However|Moreover|Furthermore|Recently|Therefore|Thus|Hence|Meanwhile|Similarly|Additionally|Consequently|Nevertheless|In addition|For example|In contrast|Finally|First|Second|Third|Later|Now|Today)\b,?\s/, VERBS = /\s(?:was|were|is|are|has|have|had|rose|fell|grew|reported|reports|found|finds|showed|shows|started|began|visited|measured|observed|declined|increased|decreased|became|remained|can|may|will|did|does)\s/;
// The entry up to the end of the list of authors: initials are no sentence ends, but the last one before a title is.
const head = t => { const s = t.slice(0, 400), m = /^(?:\[\d+\]|\d+[.)])?\s*(?:[A-Z][\p{L}’'-]+,? (?:[A-Z](?![\p{L}’'-])\.? ?){1,3}(?:,|&|and|\s)*)+/u.exec(s); return m && /[A-Z]{1,3}\.\s*$/.test(m[0]) && /^\p{Lu}/u.test(s.slice(m[0].length)) ? m[0] : s.replace(/\b[A-Z]\.\s?/g, '').split(/\.\s/)[0]; };
export const reference = t => REF.test(t) && REF2.test(t) && !PROSE.test(t) && !VERBS.test(head(t) + ' ') && !/\s(?:we|our|they|this|those|with|between|each|joined|came|contributed|by)\s/.test(head(t).replace(/^[^(]*\((?:19|20)\d\d.*$/, x => /,\s(?:we|our|they|this)\s|\sdata\b/.test(x) ? x : '') + ' ');
const back = (i, at) => { const start = at[i.start], end = i.end > i.start ? at[i.end - 1] + 1 : at[i.end]; return { a: start, b: end, rule: i.rule, cat: i.cat, sev: i.sev, fix: i.fix.slice(0, 5), word: !!i.word, info: !!i.info, en: i.en, idn: i.idn }; };
async function setDialect(d) { if (d === dialect) return; dialect = d; await linter.setDialect(d === 'gb' ? 1 : 0); await eng.init(); eng.clear(); }

const DO = {
  async words({ words }) { eng.setWords(words); return {}; },
  async para({ text, notes = [], fields = [], field, dialect: d }) {
    if (text.length > LIMIT) return { skip: 'long' };
    const { out, at, ok } = tidy(text, notes, fields); if (reference(out)) return { skip: 'reference', issues: [] };
    await setDialect(d); const r = await eng.check(out, { field, dialect: d, latex: false });
    return { issues: r.issues.filter(i => !i.doc && ok(i)).map(i => back(i, at)) };
  },
  // The whole document: only what a single paragraph cannot show. Answers per paragraph: extra findings, repeated unknown words, the reference list.
  async doc({ paras, field, dialect: d }) {
    await setDialect(d); const T = paras.map(p => p.text.length > LIMIT ? { out: '', at: [0] } : tidy(p.text, p.notes || [], p.fields || [])), from = []; let all = ''; for (const t of T) { from.push(all.length); all += t.out + '\n'; }
    const r = await eng.check(all, { field, dialect: d, latex: false }), res = paras.map(() => []), refs = [];
    const find = x => { let a = 0, b = from.length - 1; while (a < b) { const m = (a + b + 1) >> 1; from[m] <= x ? a = m : b = m - 1; } return a; };
    for (const i of r.issues) if (i.doc) { const n = find(i.start), o = from[n]; if (i.end - o <= T[n].out.length) res[n].push(back({ ...i, start: i.start - o, end: i.end - o }, T[n].at)); }
    for (let n = 0; n < from.length; n++) if (r.lists.some(([a, b]) => from[n] >= a && from[n] < b)) refs.push(n);
    const each = []; for (const n in T) if (!refs.includes(+n) && T[n].out) each.push(...(await eng.paragraph(T[n].out, false, own(field))).issues);
    return { issues: res, refs, terms: [...repeated(each)], long: paras.filter(p => p.text.length > LIMIT).length, words: r.stats?.words ?? 0 };
  },
};
const say = o => process.stdout.write(JSON.stringify(o) + '\n');
say({ ready: true });
for await (const line of readline.createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let id = null; try { const q = JSON.parse(line); id = q.id; if (!Object.hasOwn(DO, q.do)) throw 0; say({ id, ...(await DO[q.do](q)) }); } catch { say({ id, error: true }); }
}
process.exit(0);
