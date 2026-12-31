import fs from 'fs';import {make} from '../src/node.mjs';const e=await make();
const D=JSON.parse(fs.readFileSync('eval/canon.json'));let n=0,o='';const t=Date.now();
for(const d of D){const r=await e.check(d.text,{latex:false,dialect:'us'});let p=0;const ls=d.text.split('\n').map(l=>{const q=[p,p+l.length];p+=l.length+1;return q});
 for(const i of r.issues){if(i.info)continue;const k=ls.findIndex(q=>i.start>=q[0]&&i.start<=q[1]);o+=[n+k,i.start-ls[k][0],i.end-ls[k][0],(i.src==='harper'?'H:':'')+i.rule,i.cat,i.fix.join('|')].join('\t')+'\n'}n+=ls.length}
fs.writeFileSync('eval/out.runtut.tsv',o);console.log('ms',Date.now()-t);process.exit()
