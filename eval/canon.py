# One canonical text per paper (editor A), edits of all three editors mapped to it
import json,re,difflib
D=json.load(open('eval/tetra.json'));by={}
for d in D: by.setdefault(d['id'],{})[d['editor']]=d
def toks(s): return [(m.start(),m.end()) for m in re.finditer(r'\w+|[^\w\s]',s)]
out=[]
ids=sorted(by)
for k,i in enumerate(ids):
    base=by[i].get('A') or list(by[i].values())[0]
    bt='\n'.join(p['text'] for p in base['paras']);bk=toks(bt);bw=[bt[a:b] for a,b in bk]
    gold=[]
    for e,d in by[i].items():
        t='';eds=[]
        for p in d['paras']:
            if t:t+='\n'
            o=len(t);t+=p['text'];eds+=[[o+a,o+b,ty,c] for a,b,ty,c in p['edits']]
        tk=toks(t);tw=[t[a:b] for a,b in tk]
        mp={}
        for A,B,n in difflib.SequenceMatcher(None,tw,bw,autojunk=False).get_matching_blocks():
            for j in range(n): mp[A+j]=B+j
        for a,b,ty,c in eds:
            idx=[mp[q] for q,(x,y) in enumerate(tk) if x<max(b,a+1) and y>a and q in mp]
            if a==b: # insertion: anchor on neighbours
                idx=[mp[q] for q,(x,y) in enumerate(tk) if (y<=a and y>=a-2 or x>=a and x<=a+2) and q in mp]
            if idx: gold.append(dict(a=bk[min(idx)][0],b=bk[max(idx)][1],type=ty,crr=c,ed=e,ins=a==b))
    out.append(dict(id=i,split='dev' if k%2==0 else 'test',text=bt,gold=gold))
json.dump(out,open('eval/canon.json','w'))
with open('eval/lines.txt','w') as f:
    for d in out:
        for l in d['text'].split('\n'): f.write(l+'\n')
print(len(out),sum(len(d['gold']) for d in out))
