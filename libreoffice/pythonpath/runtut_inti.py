"""Indonesian checker: the Python twin of src/id/mesin.js. Same data, same answers (test/id.mjs)."""
import json, os, re, sys

BOUND = 'antar pasca non sub multi pra swa nir sosio mikro makro semi infra ultra intra inter ekstra geo bio agro auto anti se'.split()
CLITIC = ['nyalah', 'nyakah', 'nya', 'ku', 'mu', 'lah', 'kah']
NASAL = {**dict.fromkeys('bfpv', 'mem'), **dict.fromkeys('dcjzts', 'men'), **dict.fromkeys('ghkaiueo', 'meng')}
AFFIX = [re.compile(x) for x in (r'di(.{3,}?)(kan|i|)$', r'(ter|ber)(.{4,}?)(kan|i|an|)$', r'(?:ke|pe|per)(.{4,}?)an$', r'(?:ke)(ter|tidak|ber)(.{3,}?)an$',
                                 r'(?:me|pe)(ng|ny|m|n|)(.{4,}?)(kan|i|an|)$', r'(.{4,}?)(kan|i)$', r'(.{4,})isasi$')]
LETTER = 'A-Za-zÀ-ɏ'
UP, LOW = re.compile('[A-ZÀ-ÖØ-Þ]'), re.compile('[a-zß-öø-ÿ]')
TOKEN = re.compile(f"[{LETTER}]+(?:[-'’][{LETTER}]+)*")
QUOTE = re.compile('[“"][^“”"\n]{1,400}[”"]')
SPACE = re.compile('[\r\t\x0b\x0c\x1c-\x1f\x85\u00a0\u2009\u2028\u2029\u202f\ufeff]')
LINK = re.compile(r'(?:https?://|www\.|doi:)[^ \n]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]+')
F_ID = set('yang dan di dengan untuk pada dari dalam ini adalah tidak ke oleh atau sebagai dapat'.split())
F_EN = set('the of and to in is that for with as are this by was from on be'.split())
MAX = 20000
E, P = 'Ejaan', 'Imbuhan dan kata depan'
START = re.compile(r'[.!?]\s+["“(]?$')


def low(s):   # one character stays one character, as in JavaScript for these letters
    return s.lower() if len(s.lower()) == len(s) else s


def cased(a, s):
    return s[0].upper() + s[1:] if s and UP.match(a) else s


def tidy(t):
    return LINK.sub(lambda m: 'X' * len(m[0]), SPACE.sub(' ', t))


def tokens(text):
    return [(m[0], low(m[0]), m.start(), m.end()) for m in TOKEN.finditer(text)]


def language(text):
    T = tokens(text)
    i, e = sum(t[1] in F_ID for t in T), sum(t[1] in F_EN for t in T)
    return 'en' if e > i else 'id' if i or e else None


class Mesin:
    def __init__(self, folder):
        read = lambda f: open(os.path.join(folder, f), encoding='utf8').read()
        D = self.D = json.loads(read('aturan.json'))
        self.LEX, self.ROOT = {}, set()
        for l in read(os.path.join('kamus', 'kata.txt')).split('\n'):
            if not l:
                continue
            r = l.endswith('!')
            w, _, c = (l[:-1] if r else l).partition(' ')
            self.LEX[w] = int(c or 0)
            if r:
                self.ROOT.add(w)
        for w in D['istilah'] + D['sah']:
            self.LEX.setdefault(w, 0)
        self.EN = set(read('inggris.txt').split('\n'))
        self.BOUNDSET, self.NOUN, self.PLACE = set(D['terikat']), set(D['di_benda']), set(D['tempat'])
        c = lambda p, f=0: re.compile(p, f | re.A) if p else None
        self.RULES = [(n, r, c(r['re'], 0 if r.get('cs') else re.I), c(r.get('kecuali_isi')), c(r.get('wajib_isi')), c(r.get('bukan_awal'))) for n, r in enumerate(D['aturan'])]
        self.info = {r['id']: r for r in D['pesan'] + D['aturan']}
        self.set_words([])

    def set_words(self, words):
        self.own, self.memo = {w.lower() for w in words}, {}

    def known(self, w):
        v = self.memo.get(w)
        if v is None:
            v = self.memo[w] = len(w) > 64 or w in self.LEX or w in self.own or all(not x or self.plain(x) for x in w.split('-'))
        return v

    def plain(self, w):
        L = self.LEX
        for _ in range(3):
            if w in L or w in self.own or any(w.startswith(a) and len(w) - len(a) >= 4 and w[len(a):] in L for a in BOUND) or self.affixed(w):
                return True
            k = next((k for k in CLITIC if w.endswith(k) and len(w) - len(k) >= 3), None)
            if not k:
                return False
            w = w[:-len(k)]
        return False

    def affixed(self, w):
        L, R, M = self.LEX, self.ROOT, [a.match(w) for a in AFFIX]
        m = M[0]
        if m and m[1] not in self.PLACE and m[1] + m[2] not in self.PLACE and m[1] in R: return True
        m = M[1]
        if m and m[2] in R: return True
        m = M[2]
        if m and m[1] in R: return True
        m = M[3]
        if m and (m[1] + m[2] in L or m[2] in L or m[2] + 'an' in L): return True
        m = M[4]
        if m and m[2] in R and NASAL.get(m[2][0]) == 'me' + m[1] and not re.match('[ptks][aiueo]', m[2]): return True
        m = M[5]
        if m and 'me' + m[1] + m[2] in L: return True
        if re.search('(?:kan|i)$', w) and 'di' + w in L: return True
        m = M[6]
        return bool(m and (m[1] in L or m[1] + 'al' in L or m[1] + 'ize' in self.EN))

    def assimilate(self, w):
        m = re.match('(di|)(mem|men|meng|pem|pen|peng)([ptks])([aiueo][a-z]+)$', w)
        if not m: return None
        _, a, c, s = m.groups()
        if c not in {'mem': 'p', 'pem': 'p', 'men': 'ts', 'pen': 'ts', 'meng': 'k', 'peng': 'k'}[a]: return None
        f = a[0] + 'e' + {'p': 'm', 't': 'n', 's': 'ny', 'k': 'ng'}[c] + s
        return f if self.known(f) else None

    def double_k(self, w):
        m = re.match('((?:me|di)[a-z]{3,})kan(nya|)$', w)
        if not m: return None
        f = m[1] + 'kkan'
        return f + m[2] if f in self.LEX and self.LEX.get(w, 0) < self.LEX[f] else None

    def suggest(self, w):
        o = set()
        for i in range(len(w) + 1):
            a, b = w[:i], w[i:]
            K = [a + b[1:]] if b else []
            if len(b) > 1: K.append(a + b[1] + b[0] + b[2:])
            for c in 'abcdefghijklmnopqrstuvwxyz':
                if b: K.append(a + c + b[1:])
                K.append(a + c + b)
            o.update(x for x in K if x in self.LEX)
        return sorted(o, key=lambda x: (-self.LEX[x], abs(len(x) - len(w)), x))[:3]

    def check(self, raw, bidang='general'):
        """[(start, end, rule, kel, sev, [fix])], positions in characters"""
        if len(raw.encode('utf-16-le')) // 2 > MAX: return []
        D, L, text = self.D, self.LEX, tidy(raw)
        out, T, quotes = [], tokens(text), [m.span() for m in QUOTE.finditer(text)]

        def add(a, b, rule, kel, sev, fix, pr=5):
            if a < b and not any(a >= q[0] and b <= q[1] for q in quotes):
                out.append((a, b, rule, kel, sev, [x for x in fix if x != text[a:b]], pr))
        skip = False
        for i, (w, l, a, b) in enumerate(T):
            if skip:
                skip = False
                continue
            n = T[i + 1] if i + 1 < len(T) else None
            near, small, cap = n and n[2] == b + 1 and text[b] == ' ', n and LOW.match(n[0]), bool(UP.match(w))
            if l in self.own or re.match('[A-Z]{2,5}$', w): continue
            if l in D['baku'] and not (cap and l in self.EN):
                add(a, b, 'takbaku', E, 3, [cased(w, D['baku'][l])]); continue
            m = None if cap else re.match('([a-z]{4,})(nya)$', l)
            if m and m[1] in D['baku']:
                add(a, b, 'takbaku', E, 3, [D['baku'][m[1]] + m[2]]); continue
            if l in D['ragam']:
                add(a, b, 'cakapan', 'Ragam', 2, [cased(w, D['ragam'][l])]); continue
            if l == 'di' and near and small and n[1] not in self.NOUN and ('di' + n[1] in L or (re.match('[a-z]+(kan|i)$', n[1]) and n[1] not in self.ROOT and 'me' + n[1] in L)):
                add(a, n[3], 'di-terpisah', P, 3, [w + n[1]]); skip = True; continue
            if l in self.BOUNDSET and near and small and self.known(n[1]) and n[1] not in ('dan', 'atau', 'yang', 'di', 'ke', 'dari'):
                add(a, n[3], 'terikat', P, 3, [w + n[1]]); skip = True; continue
            if len(l) < 3: continue
            f = self.double_k(l)
            if f:
                add(a, b, 'kan-ganda', P, 3, [cased(w, f)]); continue
            if self.known(l) or re.search('-(?:Nya|Mu|Ku)$', w) or re.match("s['’]", l): continue
            start = a == 0 or bool(START.search(text[max(0, a - 4):a]))
            if (cap and not start) or re.search('[A-Z]{2,}|[a-z][A-Z]', w): continue
            f = self.assimilate(l)
            if f:
                add(a, b, 'peluluhan', P, 3, [cased(w, f)]); continue
            m = re.match('(di|ke)(.{3,})$', l)
            if m and m[2] in self.PLACE:
                add(a, b, 'di-serangkai', P, 3, [cased(w, m[1] + ' ' + m[2])]); continue
            m = re.match('(.{3,})pun$', l)
            if m and self.known(m[1]):
                add(a, b, 'pun', P, 3, [cased(w, m[1] + ' pun')]); continue
            if '-' in l and all(not x or x in self.EN or self.known(x) or len(x) < 3 for x in l.split('-')): continue
            m = re.match('(di|meng|men|mem|me|ter|ber)(.{4,}?)(kan|i|nya)?$', l)
            if m and m[2] in self.EN and m[2] not in self.ROOT:
                add(a, b, 'hibrida', E, 2, []); continue
            if l in self.EN or re.sub('s$', '', l) in self.EN: continue
            s = self.suggest(l)
            if len(l) > 4 and s and L[s[0]] >= 7 and not (start and cap and len(l) < 8):
                add(a, b, 'ejaan', E, 2, [cased(w, x) for x in s], 6)
        for n, r, rx, no, need, head in self.RULES:
            if 'bidang' in r and bidang not in r['bidang']: continue
            for m in rx.finditer(text):
                a, b = m.span(r['g'])
                if a < 0: continue
                k = re.search(r'[^.!?;:\n]*\Z', text[:a]).start()
                before = text[k:a]
                if r['id'] == 'koma-tetapi' and re.search(r'\bakan$', text[:a + len(m[1])], re.I): continue
                if r.get('tanpa_koma_sebelum') and ',' in text[max(k, a - r['tanpa_koma_sebelum']):a]: continue
                if no and no.search(m[0]) or need and not need.search(before) or head and head.search(before): continue
                if low(m[1]) in r['kecuali'] if 'kecuali' in r else False: continue
                if low(m[2]) in r['kecuali2'] if 'kecuali2' in r else False: continue
                if r.get('wajib_beda') and m[0][len(m[1]):len(m[0]) - len(m[2])] == r['wajib_beda']: continue
                if r.get('bukan_tanya'):
                    e = re.search('[.!?\n]', text[b:])
                    if e and e[0] == '?': continue
                cur, p = text[a:b], r.get('peta') or {}
                p = p.get(re.sub(',$', '', low(cur))) or p.get(low(cur))
                fix = [x if r.get('tetap') else cased(cur, x) for x in p] if p is not None else [self.fill(x, m) for x in r.get('fix', [])]
                add(a, b, r['id'], r['kel'], r['sev'], fix, 10 + n / 1000)
        out.sort(key=lambda x: (-x[4], -x[6], x[0]))
        ok = []
        for x in out:
            if not any(x[0] < y[1] and x[1] > y[0] for y in ok): ok.append(x)
        return [x[:6] for x in sorted(ok)]

    @staticmethod
    def fill(s, m):
        def one(q):
            x = m[int(q[2])] or ''
            return x[:1].upper() + x[1:] if q[1] else x
        return re.sub(r'\$(\^?)(\d)', one, s)


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    M = Mesin(next(d for d in (os.path.join(here, '..', 'data'), os.path.join(here, '..', '..', 'data', 'id')) if os.path.exists(os.path.join(d, 'aturan.json'))))
    if '--uji' in sys.argv:
        print(json.dumps([[[x[0], x[1], x[2], x[4], x[5]] for x in M.check(s, b)] for s, b in json.load(sys.stdin)], ensure_ascii=False))
    else:
        for s in sys.stdin.read().split('\n'):
            for x in M.check(s): print(x[2], repr(s[x[0]:x[1]]), '->', ' | '.join(x[5]), '\t', M.info[x[2]]['idn'])
