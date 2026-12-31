import sys,json,re,difflib,time,numpy as np,onnxruntime as ort
from tokenizers import Tokenizer
from concurrent.futures import ThreadPoolExecutor
D,enc,dec,inp,out=sys.argv[1:6]
tk=Tokenizer.from_file(D+'/tokenizer.json');so=ort.SessionOptions();so.intra_op_num_threads=1
E=ort.InferenceSession(f'{D}/{enc}',so);C=ort.InferenceSession(f'{D}/{dec}',so)
if inp=='-': print([i.name for i in E.get_inputs()],[i.name for i in C.get_inputs()],[o.name for o in C.get_outputs()][:3])
def gen(s):
    ids=tk.encode(s).ids; x=np.array([ids],dtype=np.int64);m=np.ones_like(x);h=E.run(None,{'input_ids':x,'attention_mask':m})[0]
    y=[0];lp=[]
    for _ in range(len(ids)+20):
        o=C.run([C.get_outputs()[0].name],{'input_ids':np.array([y],dtype=np.int64),'encoder_attention_mask':m,'encoder_hidden_states':h})[0][0,-1]
        o=o-o.max();p=np.exp(o)/np.exp(o).sum();k=int(p.argmax());lp.append(float(p[k]));
        if k==1:break
        y.append(k)
    return tk.decode(y),y[1:],lp
if inp=='-':
    for l in open(out).read().split('\n')[:40]:
        if l: print(l,'\n  =>',gen(l)[0])
    sys.exit()
W=re.compile(r"[\w'’-]+|[^\w\s]")
def edits(s,t):
    a=[(m.start(),m.end()) for m in W.finditer(s)];A=[s[i:j] for i,j in a];b=[(m.start(),m.end()) for m in W.finditer(t)];B=[t[i:j] for i,j in b]
    for op,i1,i2,j1,j2 in difflib.SequenceMatcher(None,A,B,autojunk=False).get_opcodes():
        if op=='equal':continue
        if op=='insert':
            if not A:continue
            p=a[i1][0] if i1<len(a) else a[-1][1]; yield p,p,' '.join(B[j1:j2])
        else: yield a[i1][0],a[i2-1][1],' '.join(B[j1:j2])
lines=open(inp).read().split('\n');jobs=[]
for n,l in enumerate(lines):
    for m in re.finditer(r'\S.*?(?:(?<!al)(?<!\be\.g)(?<!\bi\.e)(?<!Fig)[.!?](?=\s+[A-Z\\])|$)',l):
        if 20<len(m[0])<400: jobs.append((n,m.start(),m[0]))
t0=time.time()
with ThreadPoolExecutor(4) as ex: R=list(ex.map(lambda j:gen(j[2]),jobs))
with open(out,'w') as f:
    for (n,o,s),(t,y,lp) in zip(jobs,R):
        for a,b,c in edits(s,t): f.write('\t'.join(map(str,[n,a+o,b+o,'N',f'{min(lp):.3f}',c]))+'\n')
print('sent',len(jobs),'s',round(time.time()-t0,1))
