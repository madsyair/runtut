"""Builds data/id/kamus/kata.txt and data/id/inggris.txt.
usage: buat_kata_id.py leksikon.txt id_ID.dic df.tsv en.dic out-dir
  leksikon.txt  every form the LibreOffice Indonesian dictionary (LGPL-3.0) can make
  df.tsv        word <TAB> number of Indonesian Wikipedia articles (2023-11) that contain it in lower case
A line of kata.txt is "word", "word n" or "word n!" (n: log2 of the number of articles; "!": a base word)."""
import sys, re, json
lex, dic, df, en, out = sys.argv[1:]
W = re.compile(r'[a-z]+(?:-[a-z]+)*')
F = {w for w in open(lex, encoding='utf8').read().split('\n') if W.fullmatch(w)}
roots = {w for w in (l.split('/')[0].strip() for l in open(dic, encoding='latin1').read().split('\n')[1:]) if re.fullmatch('[a-z]{2,}', w)}
C = {}
for l in open(df, encoding='utf8').read().split('\n'):
    w, c = l.split('\t')
    if W.fullmatch(w): C[w] = int(c)
EN = {w for w in (l.split('/')[0].strip() for l in open(en, encoding='utf8').read().split('\n')[1:]) if re.fullmatch('[a-z]{3,}', w)}
R = json.load(open(out + '/aturan.json', encoding='utf8'))
bad = set(R['baku']) | set(R['ragam'])
place = set(R['tempat'])
abc = 'abcdefghijklmnopqrstuvwxyz'
def near(w):
    for i in range(len(w) + 1):
        a, b = w[:i], w[i:]
        if b: yield a + b[1:]
        if len(b) > 1: yield a + b[1] + b[0] + b[2:]
        for c in abc:
            if b: yield a + c + b[1:]
            yield a + c + b
def assimilated(w):   # mengkonsumsi, mempengaruhi: the base consonant should have gone
    m = re.fullmatch('(di|)(mem|men|meng|pem|pen|peng)([ptks])([aiueo][a-z]+)', w)
    if not m or m[3] not in {'mem': 'p', 'pem': 'p', 'men': 'ts', 'pen': 'ts', 'meng': 'k', 'peng': 'k'}[m[2]]: return False
    return m[1] + m[2][0] + 'e' + {'p': 'm', 't': 'n', 's': 'ny', 'k': 'ng'}[m[3]] + m[4] in FC
FC = F | set(C)
K = {}
for w in F:
    if w in roots or C.get(w, 0) >= 2: K[w] = C.get(w, 0)
for w, c in C.items():             # frequent words the dictionary lacks, but no English and no likely mistakes
    if w in K or w in EN or c < 50 or len(w) < 4: continue
    if any(p in bad or p in EN for p in [w] + w.split('-')) or re.sub('(nya|lah|kah)$', '', w) in bad or w.endswith('pun'): continue
    m = re.fullmatch('(di|ke)([a-z]+?)(nya)?', w)
    if (m and m[2] in place) or assimilated(w): continue
    if re.fullmatch('(?:di|me)[a-z]+[aiueo]kan', w) and w[:-3] + 'kkan' in C and C[w[:-3] + 'kkan'] > c: continue
    if any(C.get(x, 0) > 20 * c and x in F for x in near(w)): continue
    K[w] = c
for w in list(K):
    if w in bad: del K[w]
def line(w):
    c, r = max(K[w].bit_length() - 1, 0), w in roots   # 0 to 16: how common, on a log scale
    return w + (f' {c}' if c or r else '') + ('!' if r else '')
open(out + '/kamus/kata.txt', 'w', encoding='utf8').write('\n'.join(line(w) for w in sorted(K)) + '\n')
E2 = sorted(w for w in EN if w not in K)
open(out + '/inggris.txt', 'w', encoding='utf8').write('\n'.join(E2) + '\n')
print(len(K), sum(w in roots for w in K), sum(w not in F for w in K), len(E2))
