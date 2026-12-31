import json,re,sys
from collections import defaultdict
L=open('eval/lines.txt').read().split('\n');D=json.load(open('eval/canon.json'));where=[]
for d in D:
    o=0
    for l in d['text'].split('\n'): where.append((d,o));o+=len(l)+1
ART={'a','an','the'};PREP=set('in on at of to for from with by into about as over between than'.split());AUX=set('is are was were be been has have had do does did'.split())
def cls(s,t):
    a,b=s.lower().split(),t.lower().split();A,B=set(a),set(b)
    if not a and b==[',']:return 'comma+'
    if not b and a==[',']:return 'comma-'
    if len(a)<=1 and len(b)<=1 and (A|B)<=ART:return 'art+' if not a else 'art-' if not b else 'art~'
    if len(a)<=1 and len(b)<=1 and (A|B)<=PREP:return 'prep+' if not a else 'prep-' if not b else 'prep~'
    if len(a)==1 and len(b)==1:
        x,y=a[0],b[0]
        if A|B<=AUX:return 'aux'
        k=0
        while k<min(len(x),len(y)) and x[k]==y[k]:k+=1
        if k>=3 and k>=min(len(x),len(y))-3 and max(len(x),len(y))-k<=4 and x.isalpha() and y.isalpha():return 'infl' if re.search('(s|ed|ing|e|y|ies|es|d)$',x+y) else 'form'
    return 'other'
split=sys.argv[1]
S=defaultdict(lambda:defaultdict(lambda:[0,0,0,[]]))
for l in open('eval/out.n.tsv'):
    n,a,b,_,p,t=(l.rstrip('\n').split('\t')+[''])[:6];d,o=where[int(n)]
    if d['split']!=split and split!='all':continue
    a=int(a);b=int(b);s=L[int(n)][a:b];c=cls(s,t);k=e=False
    for g in d['gold']:
        if g['a']<max(b+o,a+o+1)and g['b']>a+o-(a==b)and g['b']-g['a']<80:
            k=True; crr=re.sub(r'\W+',' ',g['crr'].lower());  e|= (t.lower() in crr.split()) if t else True
    for th in(.0,.5,.7,.8,.9):
        if float(p)>=th:
            r=S[c][th];r[0]+=1;r[1]+=k;r[2]+=e;r[3].append(('+' if k else '-')+L[int(n)][max(0,a-25):a]+'['+s+'=>'+t+']'+L[int(n)][b:b+20])
for c in S:
    print(c,{th:f'{r[1]}({r[2]})/{r[0]}' for th,r in sorted(S[c].items())})
    if c!='other' and '-v' in sys.argv: [print('    ',x) for x in S[c][.5 if .5 in S[c] else 0][3][:14]]
