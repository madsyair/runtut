// Findings of review round 8, as tests. The language cases come from the reviewers and from a mass run on published abstracts.
import { make } from '../src/node.mjs'; import * as K from '../src/lock.js'; import fs from 'fs';
const src = fs.readFileSync(new URL('../libreoffice/mesin.mjs', import.meta.url), 'utf8'), a0 = src.indexOf('const REF = '), a1 = src.indexOf('\n', src.indexOf('export const reference')), reference = new Function(src.slice(a0, a1).replace(/export const reference/, 'const reference') + '\nreturn reference;')();      // the program reads its standard input when it is imported
const e = await make(); let n = 0, bad = 0; const ok = (x, what) => { n++; if (!x) { bad++; console.log('FAIL', what); } };
const chk = (t, field = 'general', dialect = 'us') => e.check(t, { field, dialect, latex: false }), show = r => r.issues.map(i => `${i.rule} “${i.text}”→${i.fix[0]}`).join(', '), SOFT = /^(?:long-sentence|same-start|abbr-)/;
const silent = [
 "We obtained a $p$-value of 0.03 and ran a $\\chi^2$ test.",
 "The design is a $2 \\times 2$ factorial.",
 "We report a $95\\%$ confidence interval.",
 "The statistic follows a $t$ distribution with $n-1$ degrees of freedom.",
 "We chose a \\(k\\)-fold scheme.",
 "Models were fitted with a `glmer` call in R.",
 "Data came from a data.csv file.",
 "The ratio of the direct effect to the total effect was 0.4.",
 "We compare the direct effect to the indirect effect.",
 "We add the direct effect to the indirect effect to obtain the total effect.",
 "We examined the robustness of the effect to the exclusion of outliers.",
 "We tested the sensitivity of the effect to the inclusion of controls.",
 "We attribute the positive effect to the training.",
 "The authors attributed the negative impact to the pandemic.",
 "We ascribe the strong effect to the design.",
 "We converted the effects to the same scale.",
 "We normalized the effect to the baseline.",
 "This systems approach has been used in health research.",
 "This systems perspective is useful.",
 "This systems biology study is new.",
 "This methods paper describes the sampling design.",
 "This methods section is long.",
 "This algorithms course is popular.",
 "This students' association was founded in 1990.",
 "This teachers' union was large.",
 "A Type II error occurs when researchers accept the null hypothesis although it is false.",
 "If we accept the null hypothesis when it is false, we make a Type II error.",
 "A Type II error occurs when a false H0 is accepted.",
 "A Type II error occurs when H0 is accepted although it is false.",
 "Failure to detect an effect does not mean we accept the null hypothesis.",
 "It is a mistake to say that the null hypothesis is accepted.",
 "The data supporting this study are in the public repository.",
 "The assumptions underlying this model are the same as before.",
 "Studies using this approach report that motivation improves.",
 "Teachers adopting this method have the option of group work.",
 "Researchers applying this method suggest that costs fall.",
 "The data supporting this study are not publicly available because of privacy restrictions.",
 "The factors that influence this process are the price and the location.",
 "The teachers who used this method have a clear advantage.",
 "The reasons behind this finding are not clear.",
 "Papers citing this study describe the same pattern.",
 "The participants completing this survey were in the second year.",
 "We attribute most of the effect to learning.",
 "The authors attribute a significant positive effect to the program.",
 "We ascribe part of the impact to the policy.",
 "Some authors attribute a strong influence to the family.",
 "The contribution of the effect to the total variance is small.",
 "We compared the direct effect to the total effect.",
 "The path from the direct effect to the outcome is shown.",
 "The research base on class size is thin.",
 "The literature base on this topic is small.",
 "The user base on the island is small.",
 "An anomaly-based detector was used.",
 "Supply-constrained firms cut output.",
 "Italy-based firms were excluded.",
 "An assembly-based approach was used.",
 "Butterfly-shaped specimens were cut.",
 "Monthly-averaged temperatures were used.",
 "The number of samples collected from the 30 patients was 90.",
 "The references are 12,5 and the items 1,2 and 3.",
 "The interval was (2,3) in both cases.",
 "The city had 1,000 inhabitants."
];
for (const t of silent) for (const f of ['general', 'statistics']) { const r = await chk(t, f); ok(!r.issues.some(i => !SOFT.test(i.rule)), `${f}: ${t} :: ${show(r)}`); }
for (const w of "cellulase maltase sucrase sulfite sulfites phosphite stenoses synthases dimers trimers adducts diuresis stented placentae conjunctival phosphine epoxide diol carbene borates plasmin secretin collagens selectins multiplet enucleated partons kaons blazars twistors spinels phasors venturi peening swaging geminates locutionary".split(' ')) { const r = await chk(`The ${w} data were recorded in the second season.`); ok(!r.issues.some(i => i.text === w), `${w} :: ${show(r)}`); }
for (const w of "seperate existance independant relevent consistant persistant catagory definate resistent occurance experement hypothisis significent percentege paramater estimeted regresion treatmant".split(' ')) { const r = await chk(`The ${w} data were recorded in the second season.`); ok(r.issues.some(i => i.text === w && i.fix.length), `${w} keeps its fix :: ${show(r)}`); }
for (const [t, w] of [['The effect to the students was small.', 'on'], ['It has a significant effect to learning outcomes.', 'on'], ['This study use the data of 2010.', 'uses'], ['In 2019, this method have a new form.', 'has'], ['We believe that this approach provide the best fit.', 'provides'], ['This methods are used widely.', 'These'], ['The p-value was 0.20, so we accept the null hypothesis.', 'fail to reject'], ['The analysis is base on the data.', 'based on'], ['It was a newly-formed team.', 'newly formed'], ['We used a experiment.', 'an'], ['He go home.', 'goes'], ['They was in the second group.', 'were'], ['\u{1D6FC} We has data.', 'have']]) { const r = await chk(t); ok(r.issues.some(i => i.fix.some(f => f.includes(w))), `${t} wants ${w} :: ${show(r)}`); }
for (const [t, want] of [['The mean was 82,5 and the reliability was 0,87. The control class had a mean of 74,3 with SD = 3.45.', ['82.5', '0.87', '74.3']], ['The score increased from 61,2 to 78,9.', ['61.2', '78.9']], ['The mean score was 74,35 points.', ['74.35']]]) { const r = await chk(t), f = r.issues.flatMap(i => i.fix).join(' | '); for (const w of want) ok(f.includes(w), `${w} in ${t} :: ${show(r)}`); }
{ const t = 'She completed an honours degree in 2020, and it was an honour to work with the teachers.'; ok(!(await chk(t, 'general', 'gb')).issues.length, 'honours gb'); ok((await chk(t)).issues.every(i => i.rule === 'variant' && /^honor/.test(i.fix[0])), 'honours us'); }
for (const w of 'homogenous resistent maintainance millenium splitted'.split(' ')) { const r = await chk(`The ${w} data were recorded in the second season.`); ok(r.issues.some(i => i.text === w), `${w} is still marked`); }
for (const [t, k] of [['We study the Lie algebra associated to a weighted tree.', 0], ['Income was associated to health in the survey.', 1]]) { const r = await chk(t); ok(r.issues.some(i => /associated/.test(i.rule)) === !!k, t + ' :: ' + show(r)); }
{ const r = await chk('We need a lot of information about it.'); ok(r.issues[0]?.fix[0] === 'much', 'much ' + show(r)); }
{ const r = await chk('Patients were anaesthetized with propofol.', 'medicine', 'gb'); ok(!r.issues.length, 'gb ' + show(r)); }
{ const r = await chk('The $x$ (A) and  , ( ) A. ( ) ABC (AB C) were used.'); ok(Array.isArray(r.issues), 'an empty word does not stop the check'); }
// LibreOffice: a sentence is no reference
for (const t of ["However, BPS (2020) reported an increase of 2-3 percent.", "Moreover, WHO (2019) reported that women aged 15-49 were at risk.", "Recently, WHO and UNICEF reported in 2019 that ages 15-49 were at risk.", "However, U.S. rates rose in 2018 by 2-3 points.", "Hepatitis B (HBV) infection was common in 2019 in adults aged 20-40.", "Hepatitis B, C and D were reported in 2019 in adults aged 20-40.", "Vitamin D (25-hydroxyvitamin D) was measured in 2019 in 20-40 women.", "Statistics Indonesia, BPS, reported in 2019 that adults aged 15-49 were at risk.", "Washington D.C. was visited in 2019 by 10-20 people."]) ok(!reference(t + ' The result show that the authors has two aims, and this studies was done.'), 'text ' + t);
for (const t of ["Smith, J. (2020). A long title about parameters. Journal of Statistics, 3(2), 4-5.", "Smith J, Lee K. A title of a paper. J Stat. 2020;3(2):4-5.", "Badan Pusat Statistik. (2020). Statistik Indonesia 2020, pp. 3-4."]) ok(reference(t), 'reference ' + t);
// Rework
const C = 'K7QX', judge = (a, b) => { const L = K.lock(a, C); return [K.judge(L, b.replace(/<(\w\d+)>/g, `⟦${C}-$1⟧`)), L]; }, S = r => JSON.stringify([r.refuse.map(x => [x.k, x.was, x.now]), r.mark.map(x => [x.k, x.was, x.now])]), has = (r, k) => r.mark.some(x => x.k === k);
for (const [a, b, k] of [['The old drug is safe in adults, and the new drug was tested in children, so we used the old one.', 'The old drug was safe in adults, and the new drug is tested in children, so we employed the old one.', 'order'], ['It works for adults with diabetes in clinics, and we used it.', 'It works for adults in diabetes with clinics, and we employed it.', 'order'], ['Is the policy effective? The study asks whether the policy was used.', 'The policy is effective. The study asks whether the policy was applied.', 'punct']]) { const [r] = judge(a, b); ok(has(r, k), k + ' ' + S(r)); }
{ const [r] = judge('We surveyed 200 (of 300) farms in the region over the year.', 'We surveyed <N1> of <N2> farms in the region over the season.'); ok(has(r, 'punct'), 'brackets ' + S(r)); }
{ const t = 'About 65.4% of the teachers agreed (Sari & Putra, 2021), and the mean rose from 61.2 to 78.9 in the class.', [r] = judge(t, t.replace('2021', '2020')); ok(r.refuse.length && !r.refuse.some(x => /65\.4|61\.2|78\.9/.test(x.was + x.now)), 'only what differs ' + S(r)); const [s] = judge(t, t.replace('teachers agreed', 'teachers approved')); ok(!s.refuse.length, 'plain values ' + S(s)); const [q] = judge(t, t.replace('61.2 to 78.9', '78.9 to 61.2')); ok(q.refuse.length || q.moves.length || q.mark.length, 'exchanged ' + S(q)); }
{ const [r] = judge('The mean was 65.4% in the northern group of villages.', 'The average was ⟦N1⟧ in the northern group of villages.'); ok(!r.refuse.some(x => x.k === 'unknown'), 'half a code ' + S(r)); }
console.log(`round 8: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
