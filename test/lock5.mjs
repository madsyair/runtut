// Round 5: what must be refused, what must be shown, and what must be accepted when an answer to "Rework" is compared.
import * as K from '../src/lock.js'; let n = 0, bad = 0; const C = 'K7QX', ok = (x, what) => { n++; if (!x) { bad++; console.log('FAIL', what); } };
const J = (a, b) => { const L = K.lock(a, C); return [K.judge(L, b.replace(/<(\w\d+)>/g, `⟦${C}-$1⟧`)), L]; }, S = r => JSON.stringify([r.refuse.map(x => [x.k, x.was, x.now]), r.mark.map(x => x.k)]);
const refuse = `
Smoking was associated with a higher risk of stroke in older adults. => Smoking increased the risk of stroke in older adults.
Exercise was associated with lower blood pressure (p = 0.03). => Exercise reduced blood pressure (<N1>).
Teacher feedback was positively associated with student motivation in all schools. => Teacher feedback contributes to student motivation in all schools.
Less than half of the participants smoked. => More than half of the participants smoked.
Fewer than ten participants withdrew from the trial. => More than ten participants withdrew from the trial.
Up to three visits were made to each home. => At least three visits were made to each home.
Children with a score of 12 or more were referred to a clinic. => Children with a score of <N1> or fewer were referred to a clinic.
Women aged 35 or older were at higher risk. => Women aged <N1> or younger were at higher risk.
Participants were followed for 12 months in the trial. => Participants were followed for <N1> years in the trial.
The study included 12 patients from the ward. => The study included <N1>% of patients from the ward.
The change was 0.42 in the villages after the training. => The change was −<N1> in the villages after the training.
The change was 0.42 in the villages after the training. => The change was <N1>% in the villages after the training.
The risk was 12 times higher in the first group. => The risk was <N1>% higher in the first group.
The method rarely fails with small samples. => The method fails with small samples.
There was little evidence of bias in the sample. => There was evidence of bias in the sample.
The results are consistent with the earlier theory. => The results are inconsistent with the earlier theory.
Income was positively related to school enrolment in both provinces. => Income was negatively related to school enrolment in both provinces.
Poverty was higher in rural areas (12.2%) than in urban areas (7.3%). In rural areas, most poor households depend on farming. => Poverty was higher in urban areas (<N1>) than in rural areas (<N2>). In rural areas, most poor households depend on farming.
Mortality rose 2-fold in men and 5-fold in women during the outbreak. => During the outbreak, mortality rose <N2> in men and <N1> in women.
Table 1 reports the results for men, and Table 2 reports the results for women. => Table 1 reports the results for women, and Table 2 reports the results for men.
Rina described the programme as “a waste of public money”, whereas Budi described it as “the best help we had”. => Rina described the programme as <Q2>, whereas Budi described it as <Q1>.
The yield increased in the northern villages. => The yield doubled in the northern villages.
The yield increased in the northern villages. => The yield increased in the northern villages with １２ units.
The yield increased in the northern villages. => The yield increased in the northern villages with ½ units.
The yield increased in the northern villages. => The yield increased in the northern villages with a dozen units.
The mean income in villages was small. => The mean income in villages (https://evil.example/a) was small.
The mean income in villages was small. => The mean income in villages was [small](a.example).
The mean income in villages was small. => The mean income in villages was <sup>small</sup>.
The mean income in villages was small. => The mean income in villages was \\input{x} small.
The mean income in villages was small. => The mean income in villages was n\u043et small.`;
for (const l of refuse.trim().split('\n')) { const [a, b] = l.replace(/\\\\/g, '\\').replace(/\\u043e/, '\u043e').split(' => '), [r] = J(a, b); ok(r.refuse.length, `should be refused: ${b} :: ${S(r)}`); }
const mark = `
Exercise was associated with sleep quality in the sample. => Exercise mattered for sleep quality in the sample.
The policy should reduce poverty by 5% in ten years. => The policy reduces poverty by <N1> in ten years.
We assume that prices are fixed at 100 in the model. => Prices are fixed at <N1> in the model.
It is possible that the effect reflects seasonal migration. => The effect reflects seasonal migration.
To the best of our knowledge, this is the first study of coral bleaching in this bay. => This is the first study of coral bleaching in this bay.
Patients were assigned to two groups and followed for 12 months. => Patients were randomly assigned to two groups and followed for <N1> months.
The poverty rate increased in rural areas and decreased in urban areas. => The poverty rate decreased in rural areas and increased in urban areas.
The proposed method is faster than the baseline on this task. => The proposed method is slower than the baseline on this task.
The mean income in the sample was small. => Jones found that the mean income in the sample was small.
Income shapes education in the long run. => Education shapes income in the long run.
Wages fell in the first year (Lee, 2019). Exports grew in the coastal towns after the reform. => Wages fell in the first year. Exports grew in the coastal towns after the reform <C1>.
The training improved the reading scores of students. The teachers used local stories in every lesson. The parents helped their children at home and visited the school. => The training improved the reading scores of students. The teachers used local stories in every lesson.`;
for (const l of mark.trim().split('\n')) { const [a, b] = l.split(' => '), [r] = J(a, b); ok(r.refuse.length || r.mark.length && (r.lost.length + r.gained.length + r.moves.length || r.mark.some(x => ['order', 'direction', 'opposite', 'moved'].includes(x.k))), `should be shown: ${b} :: ${S(r)}`); }
const accept = `
The mean score was 71.2 for boys and 74.5 for girls. => Boys had a mean score of <N1>, and girls had a mean score of <N2>.
The rate was 12% in cities and 19% in villages. => Cities had a rate of <N1> and villages a rate of <N2>.
There was no effect of age on income (p = 0.4). => Age did not affect income (<N1>).
The policy may reduce costs and may improve the quality of care. => The policy may reduce costs and improve the quality of care.
There was no effect on wages and no effect on prices. => There was no effect on wages or prices.
Sales fell because prices rose sharply in the second year. => Sales fell due to the sharp rise in prices in the second year.
The difference between the audio and the combined group was not significant (p = .41). => There was no significant difference between the audio and the combined groups (<N1>).
The hazard ratio was 0.84, which did not reach statistical significance. => The hazard ratio was <N1>, which was not statistically significant.
The error did not exceed 5% in any model. => The error was at most <N1> in any model.
A large number of studies used this scale. => Many studies used this scale.
The results were not consistent with the earlier theory. => The results were inconsistent with the earlier theory.
The rate was at least 40 in the whole sample. => The rate was <N1> or more in the whole sample.
The mean rate was 12% in the north (Lee, 2019). => In the north, the mean rate was (<N1>) <C1>.`;
for (const l of accept.trim().split('\n')) { const [a, b] = l.split(' => '), [r] = J(a, b); ok(!r.refuse.length, `faithful: ${a} → ${b} :: ${S(r)}`); }
// what is locked as one value
for (const [s, want] of [['Expression increased 2.5-fold in the liver.', '2.5-fold'], ['Children received a 5-mg dose here.', '5-mg'], ['The rate was 2.4 × 10⁻³ s⁻¹ at low pressure.', '2.4 × 10⁻³ s⁻¹'], ['The load was 3.2 × 10^6 CFU/mL in milk.', '3.2 × 10^6 CFU/mL'], ['The uptake was 14.2 µmol/L in cells.', '14.2 µmol/L'], ['The yield was 5.2 t/ha in the plots.', '5.2 t/ha'], ['The slope was β₁ = 0.34 for income.', 'β₁ = 0.34'], ['The sexes differed, χ²(1, N = 240) = 6.71, in all.', 'χ²(1, N = 240) = 6.71'], ['The sample had 1 234 women in it.', '1 234'], ['The station lies at 6.2°S in the south.', '6.2°S'], ['It lies at 6°12′30″ S near the coast.', '6°12′30″ S'], ['The score was 12.4 ± 3.1 in the group.', '12.4 ± 3.1'], ['It cost IDR 25,000 per unit there.', 'IDR 25,000'], ['The area was 12 km² in total.', '12 km²'], ['As Table II shows, the rate fell.', 'Table II']]) { const L = K.lock(s, C); ok(L.items.length === 1 && L.items[0].v === want, `locked: ${want} :: ${L.items.map(i => i.v).join('|')}`); }
ok(!K.lock('We used a 5-point scale here.', C).items.length, '5-point stays'); ok(!J('The Fe²⁺ ions were oxidised to Fe³⁺ ions in the reactor.', 'The Fe³⁺ ions were oxidised to Fe²⁺ ions in the reactor.')[0].same, 'ions');
{ const [r] = J('The Fe²⁺ ions were oxidised to Fe³⁺ ions.', 'The Fe³⁺ ions were oxidised to Fe²⁺ ions.'); ok(r.mark.some(x => x.k === 'order'), 'ions exchanged are shown'); }
// nothing hidden in the request to correct
{ const a = 'The mean income was 4,250 in men and 3,975 in women (BPS, 2020). One said “the HIV test at RSUD frightened me” there.'; for (const b of ['The mean income was <N2> in men and <N1> in women <C1>. One said <Q1> there.', 'The mean income was more than <N1> in men and <N2> in women <C1>. One said <Q1> <Q1> there.', 'Income was <N1> in men and women.', '<C1> shows the mean income was <N1> in men and −<N2> in women. One said <Q1> there.']) { const [r, L] = J(a, b), t = K.repair(L, r); ok(r.refuse.length && !/4,250|3,975|BPS|HIV/.test(t) && t.split('\n').length > 2, 'no hidden value: ' + t); } }
{ const [r] = J('The rate was 12% here in the north.', 'The rate was <N1> here in the north.'); ok(r.same, 'the same text'); }
// shapes of a code
for (const f of ['⟦K7QX‑N1⟧', '⟦K7QX−N1⟧', '⟦K7QX\\_N1⟧', '&#10214;K7QX-N1&#10215;', '<K7QX-N1>', '{K7QX-N1}', '(K7QX-N1)', '`⟦K7QX-N1⟧`', '*⟦K7QX-N1⟧*', '**⟦K7QX-N1⟧**']) { const L = K.lock('The rate was 12% in the north of the country.', C), X = K.extract(`BEGIN ${C}\nThe rate stood at ${f} in the north of the country.\nEND ${C}`, L), r = K.judge(L, X.body); ok(r.out === 'The rate stood at 12% in the north of the country.', 'code ' + f + ' :: ' + X.body + S(r)); }
{ const L = K.lock('The rate was 12% in the north. It fell later in the south of the country.', C); ok(K.extract(`The rate was ⟦${C}-N1⟧ in the north. It fell later in`, L).cut, 'cut without lines'); }
// round 6: nothing may stay unnamed
const named = r => r.refuse.length || r.mark.length || r.lost.length || r.gained.length;
for (const l of `Trade was influenced by growth in the region. => Trade influenced growth in the region.
Women were hired by firms with older managers. => Women hired firms with older managers.
The virus was transmitted to humans by bats. => The virus was transmitted by humans to bats.
The data come from developing countries in Asia. => The data come from developed countries in Asia.
The rate was high in Papua (12%). => The rate was highest in Papua (<N1>).
Our method gave a low error on the test set. => Our method gave the lowest error on the test set.
A study in Bandung found that prices fell. => Studies in Bandung found that prices fell.
Patients with diabetes or hypertension were excluded. => Patients with diabetes and hypertension were excluded.
Incomes fell to a third of the 2010 level. => Incomes fell by a third of the <N1> level.
Concentrations are given in mM for all of the samples. => Concentrations are given in MM for all of the samples.
The leaves contained more Mg than the roots did. => The leaves contained more mg than the roots did.`.split('\n')) { const [a, b] = l.split(' => '), [r] = J(a, b); ok(named(r), `named: ${b} :: ${S(r)}`); }
{ const [r] = J('Smoking is a cause of stroke in this population.', 'Smoking is the cause of stroke in this population.'); ok(r.small.lost.includes('a') && r.small.gained.includes('the'), 'small words are listed'); }
for (const b of ['12 and 450|<N1>,<N2>', '12 and 450|<N1>.<N2>', '12 and 450|<N1><N2>', '12 and 450|<N1> <N2>', '12 and 450|<N1>:<N2>', '12 and 450|.<N1> and <N2>']) { const [x, y] = b.split('|'), [r] = J(`The scores were ${x} in the two groups.`, `The scores were ${y} in the two groups.`); ok(r.refuse.some(z => z.k === 'joined'), 'joined ' + b + S(r)); }
for (const [a, b] of [['Stunting prevalence fell from 27.7% in 2019 to 21.6% in 2022, but the decline was uneven.', 'Between <N2> and <N4>, stunting prevalence fell from <N1> to <N3>, but the decline was uneven.'], ['After 8 weeks the treatment group had lower blood pressure than the control group (128 vs 136 mmHg).', 'After <N1> weeks blood pressure was lower in the treatment group than in the control group (<N2> vs <N3>).']]) { const [r] = J(a, b); ok(!r.refuse.length, `faithful: ${b} :: ${S(r)}`); }
for (const [s, k, want] of [["She said, ``I hid the illness from my husband'' then.", 'Q'], ['As \\enquote{I hid \\emph{the} illness from him} shows.', 'Q'], ['She said „I hid the illness from him“ then.', 'Q'], ['She said ”I hid the illness from him” then.', 'Q'], ['The energy was 12 mJ in it.', 'N', '12 mJ'], ['The viscosity was 5 mPa·s in it.', 'N', '5 mPa·s'], ['It was sent on 2020-05-12 to us.', 'N', '2020-05-12'], ['The rate was 2.1e-5 in it.', 'N', '2.1e-5'], ['Call +62 812-3456-7890 for it.', 'N', '+62 812-3456-7890'], ['Data are at osf.io/ab3de for all.', 'L', 'osf.io/ab3de'], ['In 2010 A new method was used.', 'N', '2010'], ['About ½ of them left.', 'N', '½']]) { const L = K.lock(s, C); ok(L.items.length === 1 && L.items[0].k === k && (!want || L.items[0].v === want) && !/illness/.test(L.text) && K.unlock(L.text, L) === s, `locked ${s} :: ${L.items.map(i => i.k + '=' + i.v).join('|')}`); }
{ const L = K.lock('One woman said “the HIV test at RSUD Garut frightened me more than the illness” in 5 villages (Lee, 2020).', C), t = K.repair(L, K.judge(L, 'One woman said “the HIV test at RSUD Garut frightened me more than the illness” in ⟦K7QX-N1⟧ villages.')); ok(!/HIV|Garut/.test(t), 'no part of a quotation: ' + t); }
{ const L = K.lock('The rate was 12% in the north.', C), X = K.extract('The rate stood at ⟦K7QX-N1⟧ in\u{E0173}\u{E0165} the no\u0001rth.', L); ok(X.hidden === 3 && X.body === 'The rate stood at ⟦K7QX-N1⟧ in the north.', 'hidden ' + JSON.stringify(X)); ok(K.judge(L, 'The rate was ⟦K7QX-N1⟧ in the ⟦rich⟧ north.').refuse.length, 'stray brackets'); ok(K.extract('Your answer changed something that must stay the same. Please', L).error === 'request', 'correction request pasted'); }
console.log(`lock5: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
