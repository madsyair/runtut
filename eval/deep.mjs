import fs from 'fs';import * as ort from 'onnxruntime-web/wasm';import {Neural,Unigram} from '../src/neural.js';import {mask} from '../src/mask.js';
const T='/tmp/hf/tiny/';const tj=JSON.parse(fs.readFileSync(T+'tokenizer.json'));
const u=new Unigram(tj);let ok=0,bad=[];const Q=JSON.parse(fs.readFileSync('/tmp/tok.json'));for(const [l,i] of Q){const g=u.encode(l);JSON.stringify(g)===JSON.stringify(i)?ok++:bad.push(l.slice(0,80))}console.log('tokenizer',ok,'/',Q.length,bad.slice(0,3));
ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=fs.readFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm');
const n=await Neural.load(ort,tj,fs.readFileSync(T+'encoder_model_quant.onnx'),fs.readFileSync(T+'init_decoder_quant.onnx'));
const part=+process.argv[3],of=+process.argv[4];const L=fs.readFileSync(process.argv[2],'utf8').split('\n');let o='',t=Date.now(),c=0;
for(let i=0;i<L.length;i++){if(i%of!==part||!L[i])continue;c++;const m=mask(L[i],false);for(const x of await n.paragraph(m.text,m.map,L[i],0))o+=[i,x.start,x.end,x.rule,x.conf.toFixed(3),x.fix[0]].join('\t')+'\n'}
fs.writeFileSync(process.argv[5],o);console.log('lines',c,'ms',Date.now()-t);process.exit()
