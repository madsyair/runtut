// Turns one paragraph into plain prose for the checkers and keeps a map back to
// the original positions, so LaTeX, math, citations and links are never edited.
const CITE_YEAR = /\((?:(?:see|e\.g\.,?|cf\.|for example,?|i\.e\.,?)\s+)?[^()]*?\b(?:1[89]|20)\d\d[a-z]?(?:[^()]*?)\)/g;
const NUM_CITE = /\s?\[\d+(?:\s?[,;–-]\s?\d+)*\]/g;
const MD_CITE = /\s?\[@[^\]]+\]/g;
const URL_RE = /\b(?:https?:\/\/|www\.|doi:\s?|10\.\d{4,}\/)\S+[^\s.,;)]|(?<![\w-])[\w-]{1,63}(?:\.[\w-]{1,63}){0,6}\.(?:com|org|net|edu|gov|int|io|id|uk|de|nl|au|jp)\b(?:\/\S*[^\s.,;)])?|(?<![\w-])[\w-]{1,80}\.(?:csv|xlsx?|docx?|pdf|txt|tex|bib|py|R|ipynb|sav|dta|json|xml|html|zip|png|jpe?g)\b/g;
const RUN = /\S{300,}|(?:[^\p{L}\s]{1,12}[ \t]){20,}/gu;                          // endless strings and long rows of figures or signs are slow or crash the grammar checker
const ENV = /\\begin\{(equation|align|alignat|gather|multline|eqnarray|displaymath|table|tabular|figure|verbatim|Verbatim|lstlisting|minted|algorithm|algorithmic|tikzpicture|thebibliography)(\*?)\}[\s\S]*?(?:\\end\{\1\2\}|$)/g;

export const isLatex = s => /\\(?:documentclass|begin\{|section\*?\{|cite[a-z]*\{|ref\{|textbf\{|emph\{)/.test(s);

export function mask(text, latex) {
  const kill = [];                               // [from, to, replacement]
  const add = (re, rep) => { for (const m of text.matchAll(re)) kill.push([m.index, m.index + m[0].length, typeof rep === 'function' ? rep(m) : rep]); };
  if (latex) {
    add(/(?<!\\)%.*$/gm, '');
    add(ENV, '');
    add(/~?\\(?:cite[a-zA-Z]*|parencite|autocite|footcite)\*?(?:\[[^\]]*\]){0,2}\{[^}]*\}/g, m => /cite(?:t|author)|textcite/.test(m[0]) ? ' Smith' : '');
    add(/\\(?:eq|auto|c|C|page)?ref\{[^}]*\}/g, '1');
    add(/\\(?:label|includegraphics|usepackage|documentclass|bibliography|bibliographystyle|input|include|begin|end|vspace|hspace)\*?(?:\[[^\]]*\])?(?:\{[^}]*\})?(?:\[[^\]]*\])?/g, '');
    add(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]/g, 'X');
    add(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?\{?|\\\\|[{}]/g, '');
    add(/~/g, ' ');
    add(/\n/g, ' ');
  }
  add(/\u00ad/g, '\u00ad');      // a soft hyphen: dropped below
  add(RUN, 'X');
  if (latex) add(/(?<!\\)\$[^$\n]+?\$/g, 'X');
  else for (const m of text.matchAll(/(?<![\\\p{L}\p{N}$])\$(?![\s$])[^$\n]{0,400}?(?<!\s)\$(?![\d$])/gu)) if (!/^\$\d[\d.,]*\s?(?:\p{L}|[,;.)] )/u.test(m[0]) || !/\p{L}{3,} \p{L}{2,}/u.test(m[0])) kill.push([m.index, m.index + m[0].length, 'X']);      // $x + y$, not “$5 … $3”
  add(/\\\([\s\S]*?\\\)/g, 'X');
  add(/\[MATH\]/g, 'X');
  for (const m of text.matchAll(CITE_YEAR)) { const k = /^\([A-Z][A-Za-z]*[A-Z]s?(?=[;,] )/.exec(m[0]); kill.push(k ? [m.index + k[0].length, m.index + m[0].length - 1, ''] : [m.index, m.index + m[0].length, '']); }      // “(TAM; Davis, 1989)” still defines TAM
  add(NUM_CITE, ''); add(MD_CITE, '');
  add(URL_RE, 'X');
  add(/`[^`\n]+`/g, 'X');
  kill.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let out = '', map = [], i = 0;
  const copy = to => { while (i < to) { out += /[\u00a0\u2007\u202f]/.test(text[i]) ? ' ' : text[i]; map.push(i++); } };      // a no-break space is a space to the rules
  for (let [a, b, r] of kill) {
    if (a < i) continue;
    copy(a);
    if (r === '' && out.endsWith(' ') && /[\s.,;:)]/.test(text[b] ?? ' ')) { out = out.slice(0, -1); map.pop(); }
    if (r === '\u00ad') { i = b; continue; }
    for (const c of r) { out += c; map.push(-1); }
    i = b;
  }
  copy(text.length); map.push(text.length);
  return { text: out, map };
}

// Quoted speech and quotations in clean text: they keep the words and the spelling of their source.
export function quotations(text) {
  const out = [], put = re => { for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]); };
  if (((text.match(/"/g) || []).length % 2) === 0) put(/"[^"]+"/g);
  put(/“[^”]+”/g);
  for (const m of text.matchAll(/(?<![\p{L}\p{N}])(?:‘(?!\d)[^‘\n]{1,600}?’(?![\p{L}])|'\p{L}(?:[^'\n]|'(?=\p{L})){0,600}'(?!\p{L}))/gu)) if (/ .* /.test(m[0])) out.push([m.index, m.index + m[0].length]);      // ‘speech of an informant’, not ’90s
  return out;
}

// Span in clean text -> span in the original, or null when it crosses hidden material.
export function unmap(map, a, b) {
  if (a === b) { const p = a ? map[a - 1] : -1; return p >= 0 ? [p + 1, p + 1] : map[a] >= 0 ? [map[a], map[a]] : null; }
  for (let k = a; k < b; k++) if (map[k] < 0 || (k > a && map[k] !== map[k - 1] + 1)) return null;
  return [map[a], map[b - 1] + 1];
}

export function paragraphs(text, latex) {
  const whole = text; if (latex) text = text.replace(ENV, m => /\n[ \t]*\n/.test(m) ? '\n'.repeat(m.length) : m);      // a blank line inside an environment does not end it
  const out = []; const re = latex ? /\n[ \t]*\n+/g : /\n+/g; let i = 0;
  const push = (a, b) => { const s = whole.slice(a, b); if (s.trim()) out.push({ start: a, text: s }); };
  for (const m of text.matchAll(re)) { push(i, m.index); i = m.index + m[0].length; }
  push(i, text.length); return out;
}
