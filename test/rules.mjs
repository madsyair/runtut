// Advice on correct and incorrect sentences; every field rule must accept its own replacement; whole-manuscript checks; hostile strings; speed.
import {make} from '../src/node.mjs';import {good,bad} from './cases.mjs';import {FIELDS} from '../src/fields.js';import {isLatex} from '../src/mask.js';
let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};const eng={us:await make(0),gb:await make(1)};
const chk=(t,field='general',dialect='us')=>eng[dialect].check(t,{field,dialect});
const SOFT=new Set(['start-and']);const show=i=>`${i.rule} "${i.text}"→${i.fix.join('|')}`;
export const apply=(t,is)=>{for(const i of [...is].filter(i=>i.fix.length).sort((a,b)=>b.start-a.start)){let e=i.end;const x=i.fix[0];if(x===''&&/\s/.test(t[e]||' ')&&(i.start===0||/\s/.test(t[i.start-1]))&&!/^\s|\s$/.test(i.text))e++;t=t.slice(0,i.start)+x+t.slice(e)}return t};
for(const [fs,ds,ss] of good)for(const d of ds)for(const fi of fs)for(const s of ss){const r=(await chk(s,fi,d)).issues.filter(i=>!SOFT.has(i.rule));ok(!r.length,`[${fi}/${d}] ${s} :: ${r.map(show).join(' ; ')}`)}
for(const [fi,s,x] of bad){const r=(await chk(s,fi)).issues;ok(r.length>0,'missed: '+s);if(x!==null)ok(apply(s,r)===x,`${s} => ${apply(s,r)} (${r.map(show).join(' ; ')})`)}
for(const [k,F] of Object.entries(FIELDS))for(const t of F.terms)if(Array.isArray(t[1]))for(const x of t[1]){const r=(await chk(`We refer to ${x} here.`,k)).issues.filter(i=>/^field-/.test(i.rule));ok(!r.length,`${k}: own replacement "${x}" is flagged ${r.map(show)}`)}
{ // whole manuscript
 const D=async(t,o)=>(await eng.us.check(t,{field:'general',dialect:'us',...o})).issues;
 let r=await D('The method is new (Lee, 2020).\nReferences\nLee, A. (2020). Title. Journal.\nAppendix A\nMany researches was done here.');ok(r.some(i=>i.rule==='researches'),'appendix after the references is checked');ok(!r.some(i=>/^cite/.test(i.rule)),'citations matched '+r.map(show));
 r=await D('We use long short-term memory (LSTM) here. The LSTM works. The LSTM is fast.');ok(!r.some(i=>/^abbr/.test(i.rule)),'LSTM defined '+r.map(show));
 r=await D('\\section{A}\nMany researches exist.\n\n\\begin{verbatim}\nmany researches\n\nthe datas was\n\\end{verbatim}\n\nGood text.');ok(r.length===1,'LaTeX environment with a blank line stays untouched '+r.map(show));
 r=await D(Array(5).fill('Penelitian ini bertujuan untuk mengetahui pengaruh pendapatan terhadap pendidikan.').join('\n'));ok(r.length===1&&r[0].rule==='indonesian','one notice for Indonesian text '+r.length);
 r=(await eng.gb.check('We analysed randomised and randomized groups. We organised it.',{dialect:'gb'})).issues;ok(r.some(i=>i.rule==='variant'),'mixed British forms');}
{ const t='The value 𝑥𝑦 shows a clear speling error 😀 and many researches exist.';const r=(await chk(t)).issues;ok(r.some(i=>i.text==='speling')&&r.some(i=>i.text==='researches'),'positions after mathematical letters '+r.map(show)); }
{ // hostile strings: must answer, quickly, and leave the checker alive
 for(const [k,t] of Object.entries({protein:'MKTAYIAKQR'.repeat(400),dna:'ACGT'.repeat(1500),peptide:Array(2000).fill('Gly').join('-')+' (GLY)',peptideLetters:Array(60).fill('Gly-Pro').join('-')+' x',dashes:'- '.repeat(6000),ones:'1 '.repeat(6000),dots:'a-'.repeat(9000),opens:'(a '.repeat(6000),brackets:'('.repeat(5000),dollar:'$'.repeat(3000),spaces:' '.repeat(20000)+'x',commas:'Although '+'a, '.repeat(5000),caps:'A B C D E F G H '.repeat(600)+'(ABCDEFGH)',emoji:'😀 many researches 😀'.repeat(300)})){const t0=Date.now();const r=await chk(t).catch(e=>null);ok(r,k+' crashed');ok(Date.now()-t0<8000,`${k} took ${Date.now()-t0} ms`)}
 ok((await chk('Many researches exist.')).issues.length===1,'checker alive after hostile text');}
{ // random texts: positions, no overlaps, fixes converge
 const P=['Many researches exist','$x_1$','(Lee, 2020)','😀','\u00a0','e\u0301','\r\n','\t','https://a.org/x','The results shows','[1, 2]','p = 0,03','“datas”','\n','a lot of','.',', ','et al.','\\cite{a}','PDRB','However the'];let s=7;const rnd=k=>(s=(s*48271)%2147483647)%k;
 for(let k=0;k<400;k++){let t='';for(let j=0;j<4+rnd(14);j++)t+=P[rnd(P.length)]+(rnd(3)?' ':'');const r=await chk(t);let e=0,good=true;for(const i of r.issues){if(t.slice(i.start,i.end)!==i.text||i.start<e)good=false;e=i.end}ok(good,'positions '+JSON.stringify(t));let u=t,q=0;for(;q<8;q++){const v=apply(u,(await chk(u)).issues);if(v===u)break;u=v}ok(q<8,'does not settle '+JSON.stringify(t))}}
{ const base=good[0][2].join(' ');let big='';while(big.split(' ').length<10000)big+=base.replace(/\d+/g,()=>String(big.length%977))+'\n';let t=Date.now();await chk(big);const a=Date.now()-t;t=Date.now();await chk(big+'x');const b=Date.now()-t;ok(a<15000,'10,000 words first check '+a);ok(b<1500,'after one letter '+b);console.log(`10,000 words: ${a} ms, after one letter: ${b} ms`)}
console.log(`rules: ${n} checks, ${f} failed`);process.exit(f?1:0);
