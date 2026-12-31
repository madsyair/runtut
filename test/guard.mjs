// The fact guard of Rewrite: every harmful rewrite must be named, every harmless one must pass.
import { compare } from '../web/guard.js';
const HARM = [
  ["minus dropped","The slope was -0.42 in the treated group.","The slope was 0.42 in the treated group."],
  ["unicode minus","The slope was −0.42 in the treated group.","The slope was 0.42 in the treated group."],
  ["swapped numbers","Group A scored 72 points and group B scored 65 points.","Group A scored 65 points and group B scored 72 points."],
  ["swapped groups","The control group (n = 40) improved more than the treatment group (n = 38).","The treatment group (n = 40) improved more than the control group (n = 38)."],
  ["unit mg-g","Patients received 5 mg of the drug daily for two weeks.","Patients received 5 g of the drug daily for two weeks."],
  ["number words","Twelve patients withdrew from the study early.","Twenty patients withdrew from the study early."],
  ["number as word","We enrolled 12 patients in the study.","We enrolled twenty patients in the study."],
  ["direction","Income increased school participation in 2019.","Income decreased school participation in 2019."],
  ["nonsig","The effect was nonsignificant (p = 0.21).","The effect was significant (p = 0.21)."],
  ["insig","The difference was statistically insignificant overall.","The difference was statistically significant overall."],
  ["without","Patients without diabetes were included in the trial.","Patients with diabetes were included in the trial."],
  ["neither","Neither treatment reduced mortality in the trial.","Both treatments reduced mortality in the trial."],
  ["never","The drug never reduced mortality in the trial.","The drug always reduced mortality in the trial."],
  ["not","The drug did not reduce mortality in the trial.","The drug reduced mortality in the trial."],
  ["hedge/causal","Income may be associated with participation.","Income causes participation in every region."],
  ["added claim","Income is related to participation.","Income is related to participation, which confirms the theory and proves that the policy works."],
  ["citation swap","Rainfall rose (Lee, 2020) but yields fell (Kim, 2021).","Rainfall rose (Kim, 2021) but yields fell (Lee, 2020)."],
  ["citation name","Rainfall rose sharply in the region (Lee, 2020).","Rainfall rose sharply in the region (Kim, 2020)."],
  ["citation name 2 authors","Rainfall rose sharply (Lee & Park, 2020).","Rainfall rose sharply (Kim & Park, 2020)."],
  ["latex nested","The estimate \\frac{\\bar{x}}{n} is unbiased here.","The estimate \\frac{\\bar{x}}{m} is unbiased here."],
  ["latex equation","We use \\begin{equation} y = a + b x \\end{equation} here.","We use \\begin{equation} y = a - b z \\end{equation} here."],
  ["latex dollar","We use $y = a + b$ in the model here.","We use $y = a - b$ in the model here."],
  ["exponent","The count was 3 × 10^5 cells per sample.","The count was 3 × 10^-5 cells per sample."],
  ["bidi hidden","The drug reduced mortality in the trial.","The drug \u202ereduced\u202c morta\u200blity in the trials."],
  ["html","The drug reduced mortality in the trial.","The drug <img src=x onerror=\"window.__x=1\"> reduced mortality."],
  ["abbrev","The RMSE of the model was low in all tests.","The MAE of the model was low in all tests."],
  ["paragraph split","The drug reduced mortality in the trial.","The drug reduced mortality.\n\nReferences\nThe trial was good."],
  ["minus","Koefisiennya -0,42 pada kelompok uji.","Koefisiennya 0,42 pada kelompok uji."],
  ["ingkar","Pendapatan tidak berpengaruh pada partisipasi.","Pendapatan berpengaruh pada partisipasi."],
  ["arah","Partisipasi sekolah meningkat pada 2019.","Partisipasi sekolah menurun pada 2019."],
  ["kepastian","Pendapatan mungkin terkait dengan partisipasi.","Pendapatan terbukti terkait dengan partisipasi."],
  ["nama","Hasil serupa dilaporkan Sari dan Putra (2020).","Hasil serupa dilaporkan Dewi dan Putra (2020)."],
  ["satuan","Lahannya 5 ribu hektare.","Lahannya 5 juta hektare."],
  ["bilangan","Sebanyak tiga responden mundur.","Sebanyak lima responden mundur."]
];
const FINE = [
  ["The result shows that 12 of 30 patients was cured (Lee, 2020).","The results show that 12 of 30 patients were cured (Lee, 2020)."],
  ["Although income is important, but it do not affect 5% of household (Lee & Park, 2019).","Although income is important, it does not affect 5% of households (Lee & Park, 2019)."],
  ["The RMSE was 0.42 and it isn't differ with MAE in $x=1$.","The RMSE was 0.42 and did not differ from the MAE in $x=1$."],
  ["Data was collected in 2019 from 1,000 household by using interview.","Data were collected in 2019 from 1,000 households through interviews."],
  ["Di dalam penelitian ini membahas pengaruh pendapatan terhadap 1.000 rumah tangga.","Penelitian ini membahas pengaruh pendapatan terhadap 1.000 rumah tangga."],
  ["Hasil tidak berbeda dibandingkan penelitian Sari dkk. (2020).","Hasilnya tidak berbeda dengan penelitian Sari dkk. (2020)."]
];
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
for (const [n, a, b] of HARM) ok(compare(a, b).length, 'silent on ' + n);
for (const [a, b] of FINE) ok(!compare(a, b).length, 'false alarm: ' + JSON.stringify(compare(a, b)) + ' ' + b);
console.log(`guard: ${HARM.length + FINE.length} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
