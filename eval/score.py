import json,sys,re
from collections import defaultdict
D=json.load(open('eval/canon.json'));split=sys.argv[2];V='-v' in sys.argv
GR={'grammar','spelling','capitalization','hyphenation','accuracy','agreement','tense','punctuation'}
where=[]
for d in D:
    o=0
    for l in d['text'].split('\n'): where.append((d,o,l));o+=len(l)+1
R=defaultdict(lambda:[0,0,[]]);hit=set();tot=ok=0;words=0
seen=set()
for d,o,l in where:
    if split in(d['split'],'all'): words+=len(l.split())
for r in open(sys.argv[1]):
    n,a,b,rule,cat,s=(r.rstrip('\n').split('\t')+['']*6)[:6];d,o,l=where[int(n)]
    if split not in (d['split'],'all'): continue
    a=int(a)+o;b=int(b)+o;k=False
    for j,g in enumerate(d['gold']):
        if g['a']<max(b,a+1) and g['b']>a and g['b']-g['a']<200: k=True;hit.add((d['id'],j))
    tot+=1;ok+=k;R[rule][0]+=1;R[rule][1]+=k
    R[rule][2].append(('+' if k else '-')+l[max(0,a-o-30):a-o]+'['+l[a-o:b-o]+'=>'+s+']'+l[b-o:b-o+25])
G=[(d['id'],j) for d in D if split in(d['split'],'all') for j,g in enumerate(d['gold']) if set(re.split('[;,] *',g['type']))&GR]
print(sys.argv[1],split,'words',words,'flags',tot,'per1000 %.1f'%(1000*tot/words),'confirmed %.1f%%'%(100*ok/max(tot,1)),'recall grammar-type edits %.1f%% of %d'%(100*len(hit&set(G))/len(G),len(G)))
if V:
    for r,(n,k,ex) in sorted(R.items(),key=lambda x:-x[1][0])[:45]: print(f'{r} {k}/{n}');[print('    ',e) for e in ex[:3]]
