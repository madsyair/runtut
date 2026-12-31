# TETRA (CC BY 4.0, Mita et al. 2022) -> JSON: text per editor + edit spans
import sys,json,glob,os,re
import xml.etree.ElementTree as ET
src,out=sys.argv[1:3]
docs=[]
for f in sorted(glob.glob(src+'/*.xml')):
    try: r=ET.parse(f).getroot()
    except Exception as e: print('skip',f,e); continue
    paras=[]
    for sec in r:
        t='';eds=[]
        for x in sec.iter():
            if x.tag not in('text','edit'):continue
            s=re.sub(r'\s+',' ',(x.text or '')).strip()
            if t and s and not re.match(r'[,.;:)\]?!%]',s) and not t.endswith(('(','[')): t+=' '
            a=len(t);t+=s
            if x.tag=='edit': eds.append([a,len(t),x.get('type',''),x.get('crr','')])
        if t: paras.append(dict(sec=sec.tag,text=t,edits=eds))
    docs.append(dict(id=r.get('id'),editor=r.get('editor'),region=r.get('region'),paras=paras))
json.dump(docs,open(out,'w'))
ids=sorted({d['id'] for d in docs});print(len(docs),len(ids),sum(len(p['text'].split()) for d in docs if d['editor']=='A' for p in d['paras']))
from collections import Counter
c=Counter(t for d in docs for p in d['paras'] for e in p['edits'] for t in re.split('[;,] *',e[2]));print(c.most_common(45))
