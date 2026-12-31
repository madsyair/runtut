// Findings of review round 9, as tests. 
import { make } from '../src/node.mjs'; import * as K from '../src/lock.js'; import fs from 'fs';
const src = fs.readFileSync(new URL('../libreoffice/mesin.mjs', import.meta.url), 'utf8'), a0 = src.indexOf('const REF = '), a1 = src.indexOf('\n', src.indexOf('export const reference')), reference = new Function(src.slice(a0, a1).replace(/export const reference/, 'const reference') + '\nreturn reference;')();      // the program reads its standard input when it is imported
const e = await make(); let n = 0, bad = 0; const ok = (x, what) => { n++; if (!x) { bad++; console.log('FAIL', what); } };
const chk = (t, field = 'general', dialect = 'us') => e.check(t, { field, dialect, latex: false }), show = r => r.issues.map(i => `${i.rule} “${i.text}”→${i.fix[0]}`).join(', '), SOFT = /^(?:long-sentence|same-start|abbr-)/;
const none = async (t, f = 'general', d = 'us') => { const r = await chk(t, f, d); ok(!r.issues.some(i => !SOFT.test(i.rule) && i.sev > 1), `${f}: ${t} :: ${show(r)}`); }, wants = async (t, w, f = 'general') => { const r = await chk(t, f); ok(r.issues.some(i => i.fix.some(x => x.includes(w))), `${t} wants ${w} :: ${show(r)}`); };
for (const t of [
 "Several student, teacher, and school factors predicted achievement.",
 "We controlled for various student, family, and school characteristics.",
 "Many system, network, and software failures were recorded.",
 "Both student, teacher, and parent questionnaires were used.",
 "Multiple question, answer, and passage triples were generated.",
 "These student, teacher, and parent surveys were validated.",
 "The sample comprised 40 student, 20 teacher, and 5 principal interviews.",
 "Two patient, three nurse, and four physician interviews were held.",
 "We ran the algorithm 10 times with different random seeds.",
 "We repeated the algorithm 100 times and averaged the results.",
 "Each participant completed the table 3 times.",
 "We solve the equation 5 times per second.",
 "The simulation was repeated for each equation 3 times.",
 "We applied the theorem 2 times.",
 "This results mainly from the high cost of data collection.",
 "This results largely from differences in sampling.",
 "This results primarily from the lower price.",
 "This results partly from measurement error.",
 "This results directly in a lower variance.",
 "This results because the two estimators share the same limit.",
 "This results when the matrix is singular.",
 "Political will determines the success of reform.",
 "Political will helps explain why reforms succeed.",
 "Free will determines moral responsibility.",
 "The school a child goes to determines later outcomes.",
 "The country they migrated to provides better services.",
 "The dose patients are exposed to determines the risk.",
 "The class a child is assigned to makes a difference.",
 "We reduced external influence to a minimum by blinding the raters.",
 "Limit outside influence to a minimum.",
 "Reforms kept political influence to a minimum.",
 "This systems integration project was completed in 2020.",
 "This systems change requires leadership.",
 "This methods development work was funded by the ministry.",
 "These sample from the posterior directly.",
 "Both sample from the posterior.",
 "These experiment with alternative designs.",
 "These condition on the observed covariates.",
 "The use of data support systems has increased.",
 "The remaining degree of freedom was used to estimate the error variance.",
 "The first degree of freedom was used.",
 "Precooling and reanalysis of cofactor data showed underreporting.",
 "The profilin and collapsin genes were sequenced.",
 "The spin precesses about the field."
]) await none(t, 'statistics');
for (const t of [
 "A number of samples were discarded because 14 patients had incomplete records.",
 "A small number of samples were missing for 8 patients.",
 "The number of samples was 12, with 40 participants in each sample."
]) await none(t, 'statistics');
for (const t of [
 "The data training step used 80% of the images.",
 "The data training process is described below.",
 "The data testing phase used 20% of the images."
]) await none(t, 'computing');
for (const t of [
 "Unlike its neighbours, the society is patrilineal.",
 "Members of the society are bound by kinship.",
 "The Royal Society was founded in 1660; the society has 1,600 fellows.",
 "The society has published the journal since 1950."
]) await none(t, 'social', 'gb');
await none('Disabled people face barriers to work.', 'social', 'gb');
for (const [t, w] of [['Many researcher have studied this topic.', 'researchers'], ['Two respondent, both women, refused.', 'respondents'], ['It is shown in table 3 of the text.', 'Table'], ['This results show that the model fits.', 'These'], ['This systems are old.', 'These'], ['The model will determines the value.', 'determine'], ['We want to determines the value.', 'determine'], ['The results does not support the hypothesis.', 'do'], ['These variables does not affect income.', 'do'], ['The model do not converge.', 'does'], ['This study do not include children.', 'does'], ['It are important to note this.', 'is'], ['The results are suitable with previous research.', 'consistent with'], ['This is suitable with the theory of Vygotsky.', 'onsistent with'], ['The book is suitable with beginners.', 'suitable for'], ['The mean scores were 74,3 and 82,5 in the end.', '74.3'], ['The test gave a significance value of 0.000.', 'below .001'], ['Sig. = .000 in the table.', 'p < .001']]) await wants(t, w);
for (const t of ['The significance value is 0.000, which is lower than 0.05.', 'The significance value was 0.000 < 0.05, so the hypothesis is rejected.']) { const r = await chk(t); ok(!r.issues.some(i => i.rule === 'sig-zero' && i.fix.some(f => /^p </.test(f))), 'spss ' + show(r)); }
for (const t of ['The scores were 4,5 and 6 for the three schools.', 'Mean scores of 3,4 and 5 were combined.']) { const r = await chk(t); ok(!r.issues.some(i => /^dec-comma/.test(i.rule)), 'list ' + show(r)); }
for (const [w, f] of "knowlege>knowledge similiar>similar differnt>different offical>official inital>initial sytem>system reponse>response maintainance>maintenance prevalance>prevalence corelation>correlation corelated>correlated intergrated>integrated recommanded>recommended wether>whether seperation>separation".split(' ').map(x => x.split('>'))) { await wants(`The ${w} group was large.`, f); const r = await chk(`The ${w} group was large. The second ${w} group was small. A third ${w} group was added.`); ok(r.issues.filter(i => i.text === w).length === 3 && !r.terms.includes(w), `${w} three times :: ${show(r)}`); }
for (const w of 'feedrate swaged hobbing augered aggrading excisable causatives concordancer declamped deff'.split(' ')) { const r = await chk(`The ${w} data were recorded in the second season.`); ok(!r.issues.some(i => i.text === w), w); }
// Round 10
for (const t of ['Teh et al. (2006) proposed it.', 'Wich et al. (2012) agree.', 'Anser et al. (2020) agree.', 'Stong (1968) proved it.', 'Harge and Smith agree.', 'The wether sheep were fed twice.', 'The nurse who helped you was friendly.', 'The two group by time interactions were small.', 'This results, therefore, in a lower price.', 'This results most likely from the small sample.', 'This results also in a lower price.', 'The robot stopped at the table 3 m from the wall.', 'He and she are teachers.']) await none(t);
for (const t of ['The site is suitable with respect to rainfall.', 'All items were suitable with the exception of item 4.', 'It is suitable with or without training.', 'The results show that the module is suitable with a few revisions.']) await none(t);
await wants('We have data and he go home.', 'goes'); await wants('Teh results were clear.', 'The'); await wants('The model is suitable with the students.', 'suitable for');
for (const t of ['Samples A, B and C contained 10-20 mg in 2019.', 'Tanah Abang, Bogor and Depok supplied 10-20 tons in 2019.', 'Jakarta, West Java and Banten recorded 10-15 cases in 2020.']) ok(!reference(t), 'text ' + t);
{ const a = 'We estimate the model with the data of all districts, % a long comment about the data that nobody has to read', b = 'and this study use the data of the census. The result show that income rose.', r = await e.check('\\section{Data}\n' + a + '\n' + b, { field: 'general', dialect: 'us', latex: true }); ok(r.issues.some(i => i.text === 'show'), 'comment :: ' + show(r)); }
for (const [x, y] of [[' ', ''], ['', '  '], ['  ', '\t']]) { const t = `We asked the farmers of the region about income. This study use${x}\n${y}the data of the national census of the year. The result${x}\n${y}show that income rose in all of the villages.`, r = await chk(t); ok(r.issues.length > 1 && r.issues.every(i => t.slice(i.start, i.end) === i.text), 'spaces at line ends :: ' + show(r)); }
{ const r = (() => { const t = 'The men, who smoked, were old and the women, who drank, were young.', L = K.lock(t, 'K7QX'); return K.judge(L, 'The men who smoked, were old and the women, who drank were young.'); })(); ok(r.mark.filter(m => m.k === 'punct').length > 1, 'two commas'); }
// Round 11
for (const t of ['Hsu, Lin, and Chen (2018) surveyed 300 online shoppers.', 'Fernandes, Silva, and Costa (2020) reported similar yields.', 'Fujii, Mori, and Sato (2011) isolated the compound.', 'Bakker & Demerouti (2007) introduced the model.', 'Hoffmann [7] proved the converse.', 'Hoffmann argues that the reform failed.', 'Kok and colleagues (2016) described the approach.', 'Teh and colleagues extended the model to nested groups.', 'Teh, Tan, and Lim (2018) surveyed rural households.', 'Wich and colleagues estimated the number of orangutans.', 'Bakker was first. The model of Bakker was extended.', 'The policy has a positive effect to the extent that firms comply.', 'This results, on average, in a 5% gain.', 'This results again in a quadratic form.', 'This results at least partly from the small sample.', 'This results not from chance but from selection.', 'This results by definition in a unit vector.', 'This results after some algebra in the following expression.']) await none(t);
for (const [t, w] of [['Knowlege was measured twice.', 'Knowledge'], ['This results are clear.', 'These'], ['This results indicate a rise.', 'These']]) await wants(t, w);
// Round 12
for (const t of ['Sri Lanka has a high literacy rate.', 'Suparman: conceptualization and writing.', 'Manurung was elected in 2010.', 'Hsu, however, found no effect.', 'Bakker was elected in 2010.']) await none(t);
await wants('Furthermroe (see Table 2) the rate fell.', 'Furthermore');
// Round 13
await wants('Several approach were used in this study.', 'approaches');
for (const t of ['Both test for a unit root in the series.', 'These test for a unit root in the residuals.', 'Several approaches were used in this study.']) await none(t);
// The same advice with an indent and with the line ends of a PDF; positions are those of the text that was given
{ const t = 'This study use the data of the census. The result show that income rose.', a = await chk(t); for (const x of ['\t', ' ', '    ']) { const r = await chk(x + t); ok(show(r) === show(a) && r.issues.every(i => (x + t).slice(i.start, i.end) === i.text), 'indent :: ' + show(r)); } }
{ const t = 'We asked the farmers of the region about income. This study use\nthe data of the national census of the year. The result\nshow that income rose in all of the villages. This model\nhave two parameters.', r = await chk(t), a = await chk(t.replace(/\n/g, ' ')); ok(r.issues.length === a.issues.length && r.issues.length > 2 && r.issues.every(i => t.slice(i.start, i.end) === i.text), `lines :: ${show(r)} / ${show(a)}`); }
{ const r = await chk('We asked the farmers of the northern region about their wel-\nfare and the income of their house-\nhold in the past year.'); ok(!r.issues.some(i => i.rule === 'SpellCheck'), 'divided words ' + show(r)); }
{ const t = 'Intro\nSmith and colleagues (2018) found it (Lee, 2017). Kim and her colleagues (2016) differ. Efron (1979/1994) did it. Park and co-workers (2015) agree. Black and co-authors (2014) too.\n\nReferences\nBlack, H. (2014). A. B, 1, 1-2.\nEfron, B. (1994). A. B.\nKim, J. (2016). A. B, 1, 1-2.\nLee, X. (2017). A. B, 1, 1-2.\nPark, H. (2015). A. B, 1, 1-2.\nSmith, A., & Jones, B. (2018). A. B, 1, 1-2.\nZorn, B. (2011). A. B, 1, 1-2.\n', r = await chk(t), u = r.issues.filter(i => i.rule === 'cite-unused'); ok(u.length === 1 && /Zorn/.test(u[0].text + u[0].en), 'cited ' + u.map(i => i.en)); }
// LibreOffice
for (const t of [
 "Following WHO (2019), we define adults as those aged 20-59.",
 "Following BPS (2020), we divided households into groups of 1-2 and 3-4 persons.",
 "Using BPS (2020) data, we selected 10-15 villages.",
 "Unlike BPS (2020), we count workers aged 15-64.",
 "Schools A, B and C joined the study in 2019, with 20-25 pupils in each class.",
 "Villages A and B joined the study in 2019, with 20-25 farmers each.",
 "Participants A, B and C came in 2019 from 10-12 villages.",
 "Central Java, DKI and Bali contributed 40-50 percent of output in 2019.",
 "Vitamin C, taken daily between 2010 and 2015 by 20-40 patients, helped them."
]) ok(!reference(t + ' The result show that the authors has two aims, and this studies was done.'), 'text ' + t);
for (const t of [
 "Tan A, Goh B. Childrens health is affected by labour. Lancet. 2011;3:4-9.",
 "Smith J, Doe A. What is the effect of diet on health? Lancet. 2010;12(3):45-50.",
 "World Health Organization. (2019). Diabetes is rising. https://who.int/x",
 "Kahneman D, Tversky A. Prospect theory. Econometrica. 1979;47(2):263-91."
]) ok(reference(t), 'reference ' + t);
// Rework
const C = 'K7QX', judge = (a, b) => { const L = K.lock(a, C); return K.judge(L, b.replace(/<(\w\d+)>/g, `⟦${C}-$1⟧`)); }, S = r => JSON.stringify([r.refuse, r.mark, r.gained]);
{ const t = 'The score was 65.4% and the team visited the site in March.', L = K.lock(t, C); for (const x of [L.text.replace(`${C}-N1`, 'N1'), L.text.replace(/(⟦[^⟧]*⟧)/g, '**$1**')]) ok(K.judge(L, K.extract(x, L).body).same, 'unchanged ' + x); }
{ const t = 'The mean score of group A = 12 points, and x = y in the north. The site (Lee, 2019) was wet.', L = K.lock(t, C), r = K.judge(L, K.extract(L.text.replace('x = y', 'x =\u0338 y').replace('wet', 'damp'), L).body); ok(r.refuse.length || r.gained.includes('≠') || r.mark.some(m => m.k === 'punct'), 'unequal ' + S(r)); }
{ const t = 'The loss was 12 units and the gain was 45 units in 2010 for the farmers of the whole group (Lee, 2019).', L = K.lock(t, C), id = L.items.find(i => i.v === '45').id, c = `⟦${C}-${id}⟧`; for (const [a, b] of [[c + ' units', c + '. Units'], ['the gain', 'the "gain"'], ['the gain', 'the (gain)']]) { const r = K.judge(L, L.text.replace(a, b).replace('farmers', 'growers')); ok(r.refuse.length || r.mark.some(m => m.k === 'punct'), 'sign ' + b + ' ' + S(r)); }
  for (const i of L.items) for (const s of ';:!?-') for (const x of [s + `⟦${C}-${i.id}⟧`, `⟦${C}-${i.id}⟧` + s]) { const r = K.judge(L, L.text.replace(`⟦${C}-${i.id}⟧`, x)); ok(r.refuse.length || r.mark.some(m => m.k === 'punct' && m.was !== m.now), 'visible ' + x + S(r)); } }
console.log(`round 9: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
