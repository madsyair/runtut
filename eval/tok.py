import json;from tokenizers import Tokenizer
t=Tokenizer.from_file('/tmp/hf/tiny/tokenizer.json');L=[l for l in open('eval/lines.txt').read().split('\n') if l][:400]+open('eval/id.txt').read().split('\n')[:-1]
json.dump([[l,t.encode(l).ids] for l in L],open('/tmp/tok.json','w'))
