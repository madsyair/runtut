// The harness: builds the app, then runs every check. npm test [-- --fast] skips the build.
import {spawn} from 'child_process';const run=(...a)=>new Promise(r=>{const p=spawn(process.execPath,a,{stdio:['ignore','pipe','inherit']});let o='';p.stdout.on('data',d=>o+=d);p.on('close',c=>{console.log(o.trim());r(c)})});
if(!process.argv.includes('--fast')&&await run('build.mjs','--offline'))process.exit(1);
const codes=await Promise.all(['rules','guard','id','lock','lock5'].map(f=>run(`test/${f}.mjs`)));for(const f of ['ronde2','ronde4','ronde5','ronde7','ronde8','ronde9','ui'])codes.push(await run(`test/${f}.mjs`));      // these measure time: one after the other
const bad=codes.filter(Boolean).length;console.log(bad?'HARNESS: '+bad+' group(s) failed':'HARNESS: all passed');process.exit(bad?1:0);
