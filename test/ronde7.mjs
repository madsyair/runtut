// Findings of review round 7, as tests.
import { make } from '../src/node.mjs'; import * as K from '../src/lock.js'; import fs from 'fs';
const line = /const REF = (\/.*\/u), REF2 = (\/.*\/i);/.exec(fs.readFileSync(new URL('../libreoffice/mesin.mjs', import.meta.url), 'utf8')), [REF, REF2] = [line[1], line[2]].map(x => { const k = x.lastIndexOf('/'); return new RegExp(x.slice(1, k), x.slice(k + 1)); }), reference = t => REF.test(t) && REF2.test(t);      // the program reads its standard input when it is imported
const e = await make(); let n = 0, bad = 0; const ok = (x, what) => { n++; if (!x) { bad++; console.log('FAIL', what); } };
const chk = (t, field = 'general', dialect = 'us') => e.check(t, { field, dialect, latex: false }), show = r => r.issues.map(i => `${i.rule} “${i.text}”→${i.fix[0]}`).join(', '), SOFT = /^(?:long-sentence|same-start|abbr-)/;
const clean = `The main limitation of this study is, however, the small sample.
The most important predictor is, however, the age of the household head.
The aim of this paper is, therefore, the development of a new index.
The effect of age has been, however, the subject of debate.
The research question is, therefore, the following.
The results show that the main driver is, however, the price.
These data do not show, however, the direction of the effect.
The study did not examine, however, the long-term effects.
Our results do not support, however, the view that prices are sticky.
There were a mean of 4.2 visits per patient.
There were a median of 3 children per household.
There were a pair of studies in 2010.
There are a minority of cases in which this fails.
Farmers live on one bank; on the other side, a factory was built.
Cells on the other side, by contrast, were smooth.
On the other side, the wall was painted white.
Results were no different with other data.
Results are different with those data.
With a Bayes factor of 0.1, we can accept the null hypothesis.
Unlike frequentist tests, Bayes factors can accept the null hypothesis.
Although prices rose, yet another crisis followed.
While costs fell, but only slightly, revenue rose.
Although the model is simple, yet accurate, it fails here.
While the effect is small, however small it may be, it matters.
Because income is low, so too is demand.
Patients at high risk result in higher costs.
Children from families with low income study fewer hours.
Patients at high risk process information slowly.
The rock was hard to the touch.
Soil was hard to a depth of 10 cm.
As shown in Figure 2a and b, wages rose.
The peak in Figure 2a is sharp.
Hypothesis 1a is supported.
H1a is supported, and H1b is not.
The results are shown in Table 2a and in the text.
As Fig. 1a illustrates, the effect is small.
Table 1a includes the full sample.
Equation 3a implies that x is finite.
Compounds 3a and 3b were obtained.
Lee, 2019a is the main source.
Let a and b be constants.
The parameters a and b were estimated.
Groups a and b were merged.
Coverage rose from 60% to 70%, while costs increased by 10%.
The accuracy improved from 80% to 85%, and the training time fell by 5%.
Unemployment fell from 10% to 5% as output grew by 5%.`.split('\n');
for (const t of clean) { const r = await chk(t); ok(!r.issues.some(i => !SOFT.test(i.rule)), `${t} :: ${show(r)}`); }
for (const [t, want] of [['The sample was small, however, the results were stable.', 'small; however'], ['The rate rose from 10% to 15%, a rise of 5%.', '5 percentage points'], ['Although the sample was small, but the results were stable.', 'small, the results'], ['Because the sample was small, so the results were unstable.', 'small, the results'], ['It is a important result.', 'an important'], ['There are a study on this topic.', 'There is a study'], ['The accept the null hypothesis rule was used and we accept the null hypothesis.', 'fail to reject'], ['The task is hard to solve by hand.', 'difficult to solve'], ['A high quality data set was used.', 'high-quality data']]) { const r = await chk(t); ok(r.issues.some(i => i.fix.some(x => (t.slice(0, i.start) + x + t.slice(i.end)).includes(want))), `${t} :: ${show(r)}`); }
for (const w of 'tailings ascitic spalled phenological compliers enrollees windings borings globulins volatiles advisees'.split(' ')) { const r = await chk(`The ${w} group was recorded in the second season.`); ok(!r.issues.some(i => i.text === w && i.fix.length), `${w} :: ${show(r)}`); }
for (const t of ['Hepatitis B vaccination started in 1997 for infants aged 0-7 days. The result show that it works.', 'Vitamin D levels were measured in 2019 in women aged 20-40.', 'Influenza A was reported in 2019 in children aged 2-5 years.', 'Indonesia GDP growth in 2020 was 2-3 percent.', 'Global CO emissions fell in 2020 by 5-7 percent.', 'Since U.S. rates rose in 2018 by 2-3 points, prices fell.', 'Student T tests were run in 2019 on 10-20 samples.']) ok(!reference(t), 'no reference: ' + t);
for (const t of ['Smith, J. (2020). A long title about parameters. Journal of Statistics, 3(2), 4-5.', 'Smith J, Lee K. A title of a paper. J Stat. 2020;3(2):4-5.', '1. Smith JA, Lee K. A title. J Stat. 2020;3(2):4-5.', 'Badan Pusat Statistik. (2020). Statistik Indonesia 2020, pp. 3-4.', 'Smith J. A title. J Stat 2020;3:4-5.', 'Van Dyk D.A. and Meng X.L., The art of data augmentation, 2001, pp. 1-50.']) ok(reference(t), 'reference: ' + t);
// Rework
const C = 'K7QX', judge = (a, b) => { const L = K.lock(a, C); return [K.judge(L, b.replace(/<(\w\d+)>/g, `⟦${C}-$1⟧`)), L]; }, S = r => JSON.stringify([r.refuse.map(x => [x.k, x.was, x.now]), r.mark.map(x => [x.k, x.was, x.now])]);
for (const [a, b] of [['The incomes were 12, 450, and 7 in the groups.', 'The incomes were <N1>,<N2>, and <N3> in the groups.'], ['Values were 3, 500 and 700 kg in the plots.', 'Values were <N1>,<N2> and <N3> in the plots.'], ['The mean was 12. 45 villages were visited later.', 'The mean was <N1>.<N2> villages were visited later.'], ['We sampled in 2010 45 villages in the north.', 'We sampled in <N1><N2> villages in the north.']]) { const [r] = judge(a, b); ok(r.refuse.some(x => x.k === 'joined'), `joined: ${b} ${S(r)}`); }
for (const [a, x] of [['The fee was Rp 5.000.000 in the first year of the programme.', '5.000.000'], ['The effect was clear (p < 0.05) in the first year.', '0.05'], ['The rate was 12.5% in the first year of it.', '12.5'], ['It was sent on 2020-05-12 to the first office.', '2020-05']]) { const L = K.lock(a, C), t = K.repair(L, K.judge(L, L.text.replace(/⟦[^⟧]*⟧/, x))); ok(!t.includes(x), `no value in the request: ${x} :: ${t}`); }
for (const s of ['She said ‚I hid the illness from him‘ in May.', 'She said »I hid the illness from him« in May.', 'She said 「I hid the illness from him」 in May.', 'She said ＂I hid the illness from him＂ in May.']) { const L = K.lock(s, C); ok(!/illness/.test(L.text) && K.unlock(L.text, L) === s, 'quotation ' + L.text); }
for (const s of ['Call 0812-3456-7890 for it now.', 'It was sent on 12-05-2020 to him.', 'See ORCID 0000-0002-1825-0097 for him.', 'The motor drew 5 A at full load.']) { const L = K.lock(s, C); ok(!/\d|\bA\b/.test(L.text.replace(/⟦[^⟧]*⟧/g, '')), 'locked ' + L.text); }
{ const [r] = judge('The patients, who smoked, had a high risk of disease.', 'The patients who smoked had a high risk of disease.'); ok(r.mark.some(x => x.k === 'clause'), 'commas ' + S(r)); }
{ const [r] = judge('Scores rose after eight weeks. The teachers used local stories in every lesson.', 'Scores rose after eight weeks. Local stories were used by the teachers in every lesson.'), v = r.mark.find(x => x.k === 'voice'); ok(v && /^The teachers used/.test(v.was) && /^Local stories/.test(v.now), 'voice ' + S(r)); }
{ const [r] = judge('The result showed that prices fell in the north.', 'Results showed that prices fell in the north.'); ok(!r.mark.some(x => x.k === 'name'), 'no new name ' + S(r)); }
console.log(`round 7: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
