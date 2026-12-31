// Command line check: node check.mjs [--field statistics] [--dialect us|gb|id] [--style] [--deep] [--json] < text
import fs from 'fs';import {make} from './src/node.mjs';
const a=process.argv.slice(2),v=(k,d)=>a.includes(k)?a[a.indexOf(k)+1]:d;const text=fs.readFileSync(0,'utf8');const eng=await make(v('--dialect','us')==='gb'?1:0);
const t=Date.now(),r=await eng.check(text,{field:v('--field','general'),dialect:v("--dialect","us"),style:a.includes("--style")});
if(a.includes('--json'))console.log(JSON.stringify(r,null,1));else{for(const i of r.issues){const l=text.slice(0,i.start).split('\n').length;console.log(`${l}:${i.start}\t[${i.cat}/${i.rule}]\t"${i.text}" -> ${i.fix.map(x=>JSON.stringify(x)).join(' | ')||'(no fix)'}\t${i.en}`)}console.log(`${r.issues.length} suggestions, ${Date.now()-t} ms`)}
process.exit(0);
