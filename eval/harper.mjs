import * as H from 'harper.js';import {binaryInlined} from 'harper.js/binaryInlined';import fs from 'fs';
const l=new H.LocalLinter({binary:binaryInlined,dialect:0});await l.setup();
const lines=fs.readFileSync(process.argv[2],'utf8').split('\n');if(!lines.at(-1))lines.pop();
let o='',t=Date.now();
for(let n=0;n<lines.length;n++){const cp=Array.from(lines[n]);const g=await l.organizedLints(lines[n],{language:'plaintext'});
 for(const [r,ls] of Object.entries(g))for(const x of ls){const s=x.span();const p=cp.slice(0,s.start).join('').length,q=cp.slice(0,s.end).join('').length;
 o+=[n,p,q,r,x.lint_kind(),x.suggestions().slice(0,3).map(z=>z.get_replacement_text()).join('|')].join('\t')+'\n'}}
fs.writeFileSync(process.argv[3],o);console.log('ms',Date.now()-t,'rules',Object.keys(await l.getDefaultLintConfig()).length);process.exit()
