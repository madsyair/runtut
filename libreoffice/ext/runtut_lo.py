# Runtut in LibreOffice Writer: the grammar checker service and the Runtut menu. The checking itself is done by runtut_mesin (a local process).
import json, os, sys, threading, time
import uno, unohelper
from com.sun.star.awt import XCallback
from com.sun.star.beans import PropertyValue
from com.sun.star.lang import Locale, XServiceDisplayName, XServiceInfo, XServiceName
from com.sun.star.linguistic2 import LinguServiceEvent, ProofreadingResult, SingleProofreadingError, XLinguServiceEventBroadcaster, XProofreader
from com.sun.star.task import XJobExecutor

IMPL, MENU, PROOF, ID = 'id.runtut.Pemeriksa', 'id.runtut.Menu', 'com.sun.star.linguistic2.Proofreader', 'id.runtut.libreoffice'
COUNTRIES = ('US', 'GB', 'AU', 'CA', 'NZ', 'ZA', 'IE', 'IN')
T = {
    'title': ('Runtut', 'Runtut'),
    'off_start': ('The checker could not be started on this computer. Nothing is being checked.', 'Pemeriksa tidak bisa dijalankan di komputer ini. Naskah tidak diperiksa.'),
    'off_crash': ('The checker stopped several times. Nothing is being checked now.', 'Pemeriksa beberapa kali terhenti. Naskah sekarang tidak diperiksa.'),
    'retry': ('Start it again?', 'Jalankan lagi?'),
    'loading': ('The checker is loading. Marks appear in a few seconds.', 'Pemeriksa sedang dimuat. Tandanya muncul beberapa detik lagi.'),
    'active': ('Active. {n} paragraphs checked since LibreOffice was opened.', 'Aktif. {n} paragraf sudah diperiksa sejak LibreOffice dibuka.'),
    'waiting': ('{n} paragraphs are still waiting.', '{n} paragraf masih menunggu.'),
    'idle': ('Ready. No English paragraph has been checked yet.', 'Siap. Belum ada paragraf berbahasa Inggris yang diperiksa.'),
    'skipped': ('{n} paragraphs were skipped because they are very long or could not be read.', '{n} paragraf dilewati karena sangat panjang atau tidak bisa dibaca.'),
    'other': ('Another grammar checker ({x}) is chosen for English, so Runtut is not used. Use Runtut for English instead?', 'Pemeriksa tata bahasa lain ({x}) dipilih untuk bahasa Inggris, jadi Runtut tidak dipakai. Pakai Runtut untuk bahasa Inggris?'),
    'none': ('Runtut is not switched on for English. Switch it on?', 'Runtut belum dinyalakan untuk bahasa Inggris. Nyalakan?'),
    'auto': ('Checking as you type is switched off, so no marks can appear. Switch it on?', 'Pemeriksaan saat mengetik sedang dimatikan, jadi tandanya tidak bisa muncul. Nyalakan?'),
    'lang': ('{n} of {m} paragraphs are not marked as English, so they are not checked. If they are English, use Runtut > Mark text as English.', '{n} dari {m} paragraf tidak bertanda bahasa Inggris, jadi tidak diperiksa. Jika isinya bahasa Inggris, pakai Runtut > Tandai teks sebagai bahasa Inggris.'),
    'limits': ('Abbreviations, consistent spelling, and citations against the reference list are checked only by Runtut > Check whole document. Checking happens on this computer, without internet.', 'Singkatan, keseragaman ejaan, dan kecocokan sitasi dengan daftar pustaka hanya diperiksa lewat Runtut > Periksa seluruh dokumen. Pemeriksaan berlangsung di komputer ini, tanpa internet.'),
    'checking': ('Runtut is checking the document', 'Runtut memeriksa dokumen'),
    'nodoc': ('Open a text document first.', 'Buka dokumen teks lebih dahulu.'),
    'noenglish': ('No paragraph in this document is marked as English, so nothing was checked. Mark the text as English now?', 'Tidak ada paragraf yang bertanda bahasa Inggris, jadi tidak ada yang diperiksa. Tandai teksnya sebagai bahasa Inggris sekarang?'),
    'failed': ('The document could not be checked as a whole. Paragraphs are still checked one by one.', 'Dokumen gagal diperiksa secara utuh. Paragraf tetap diperiksa satu per satu.'),
    'done': ('{w} words in {n} English paragraphs checked at {t}.', '{w} kata dalam {n} paragraf berbahasa Inggris diperiksa pukul {t}.'),
    'found': ('{n} suggestions concern the document as a whole. They are underlined in the text; right-click to see them.', '{n} saran menyangkut dokumen secara utuh. Letaknya digarisbawahi di naskah; klik kanan untuk membacanya.'),
    'nofound': ('No suggestions about the document as a whole. Other suggestions stay underlined in the text.', 'Tidak ada saran yang menyangkut dokumen secara utuh. Saran lainnya tetap digarisbawahi di naskah.'),
    'again': ('After larger changes, run this check again.', 'Setelah banyak perubahan, jalankan pemeriksaan ini lagi.'),
    'markall': ('Nothing is selected. Mark the whole document as {x}?', 'Tidak ada teks yang dipilih. Tandai seluruh dokumen sebagai {x}?'),
    'settings': ('Runtut settings', 'Setelan Runtut'),
    'field': ('Research field', 'Bidang riset'),
    'explain': ('Language of the explanations', 'Bahasa penjelasan'),
    'style': ('Also show style suggestions', 'Tampilkan juga saran gaya bahasa'),
    'spell': ('Also mark unknown words, even if LibreOffice does', 'Tandai juga kata tak dikenal, walaupun LibreOffice sudah menandainya'),
    'variant': ('Spelling (American or British) follows the language of the text in LibreOffice.', 'Ejaan (Amerika atau Britania) mengikuti bahasa teks di LibreOffice.'),
    'words': ('Accepted words, one per line', 'Kata yang diterima, satu per baris'),
    'restore': ('Restore {n} ignored rules', 'Pulihkan {n} aturan yang diabaikan'),
    'ok': ('Save', 'Simpan'), 'cancel': ('Cancel', 'Batal'),
}
DEFAULT = {'field': 'general', 'explain': '', 'style': True, 'spell': False, 'ignored': [], 'words': []}
G = {}                                                               # one engine and one set of settings for all instances
LOCK = threading.RLock()


def prop(name, value):
    p = PropertyValue(); p.Name = name; p.Value = value; return p


def config(ctx, path, name):
    c = ctx.ServiceManager.createInstanceWithContext('com.sun.star.configuration.ConfigurationProvider', ctx)
    return c.createInstanceWithArguments('com.sun.star.configuration.ConfigurationAccess', (prop('nodepath', path),)).getPropertyValue(name)


def ui_language(ctx):
    try:
        return 1 if config(ctx, '/org.openoffice.Setup/L10N', 'ooLocale').startswith('id') else 0
    except Exception:
        return 0


def shared(ctx):
    with LOCK:
        if not G:
            home = uno.fileUrlToSystemPath(ctx.getValueByName('/singletons/com.sun.star.deployment.PackageInformationProvider').getPackageLocation(ID))
            paths = ctx.ServiceManager.createInstanceWithContext('com.sun.star.util.PathSubstitution', ctx)
            user = os.path.join(uno.fileUrlToSystemPath(paths.substituteVariables('$(user)', True)), 'runtut')
            import runtut_mesin
            G.update(home=home, user=user, ui=ui_language(ctx), set=dict(DEFAULT), extra={}, refs=set(), terms=set(), listeners=[], key=runtut_mesin.key)
            try:
                with open(os.path.join(user, 'setelan.json'), encoding='utf-8') as f:
                    s = json.load(f)
                G['set'].update({k: s[k] for k in DEFAULT if k in s and isinstance(s[k], type(DEFAULT[k]))})
            except (OSError, ValueError, AttributeError):
                pass
            with open(os.path.join(home, 'bidang.json'), encoding='utf-8') as f:
                G['fields'] = json.load(f)
            G['mesin'] = runtut_mesin.Mesin(os.path.join(home, 'mesin'), user, again); G['mesin'].words = list(G['set']['words'])
    return G


def save():
    os.makedirs(G['user'], mode=0o700, exist_ok=True); f = os.path.join(G['user'], 'setelan.json')
    with open(f + '.baru', 'w', encoding='utf-8') as h:
        json.dump(G['set'], h, ensure_ascii=False)
    os.replace(f + '.baru', f)


def again():                                                         # ask LibreOffice to check the open documents once more
    for source, l in list(G.get('listeners', [])):
        try:
            e = LinguServiceEvent(); e.Source = source; e.nEvent = 8; l.processLinguServiceEvent(e)
        except Exception:
            G['listeners'] = [x for x in G['listeners'] if x[1] is not l]


def tr(k, **a):
    return T[k][G['ui']].format(**a)


def dialect(locale):
    return 'us' if locale.Country in ('US', '') else 'gb'


def positions(props, name):
    for p in props:
        if p.Name == name and p.Value:
            return [int(x) for x in p.Value]
    return []


def spelled_by_office(ctx, locale):
    now = time.monotonic(); k = locale.Language + locale.Country; c = G.setdefault('speller', {})
    if k not in c or now - c[k][0] > 30:
        try:
            c[k] = (now, bool(ctx.ServiceManager.createInstanceWithContext('com.sun.star.linguistic2.LinguServiceManager', ctx).getSpellChecker().hasLocale(locale)))
        except Exception:
            c[k] = (now, False)
    return c[k][1]


class Pemeriksa(unohelper.Base, XProofreader, XServiceInfo, XServiceName, XServiceDisplayName, XLinguServiceEventBroadcaster):
    def __init__(self, ctx, *a): self.ctx = ctx
    def getImplementationName(self): return IMPL
    def supportsService(self, x): return x == PROOF
    def getSupportedServiceNames(self): return (PROOF,)
    def getServiceName(self): return IMPL
    def getServiceDisplayName(self, l): return 'Runtut'
    def hasLocale(self, l): return l.Language == 'en'
    def getLocales(self): return tuple(Locale('en', c, '') for c in COUNTRIES)
    def isSpellChecker(self): return False

    def addLinguServiceEventListener(self, l):
        shared(self.ctx)['listeners'].append((self, l)); return True

    def removeLinguServiceEventListener(self, l):
        g = shared(self.ctx); g['listeners'] = [x for x in g['listeners'] if x[1] != l]; return True

    def ignoreRule(self, rule, locale):
        g = shared(self.ctx)
        if rule not in g['set']['ignored']:
            g['set']['ignored'].append(rule); save()

    def resetIgnoreRules(self):
        g = shared(self.ctx)
        if g['set']['ignored']:
            g['set']['ignored'] = []; save()

    def doProofreading(self, doc, text, locale, start, end, props):
        r = ProofreadingResult(); r.aDocumentIdentifier = doc; r.aText = text; r.aLocale = locale; r.xProofreader = self; r.aErrors = ()
        n = len(text.encode('utf-16-le', 'surrogatepass')) // 2      # the whole paragraph in one answer, so nothing between two sentences is lost
        r.nStartOfSentencePosition = start; r.nBehindEndOfSentencePosition = n; r.nStartOfNextSentencePosition = n
        try:
            if text.strip():
                r.aErrors = tuple(self.errors(text, locale, start, props))
        except Exception:                                            # never let a fault reach Writer
            pass
        return r

    def errors(self, text, locale, start, props):
        g = shared(self.ctx); s = g['set']; own = g['key'](text)
        if own in g['refs']:
            return []
        a = g['mesin'].paragraph(text, positions(props, 'FootnotePositions'), positions(props, 'FieldPositions'), s['field'], dialect(locale))
        if not a:
            return []
        lang = s['explain'] or ('id' if g['ui'] else 'en'); spell = s['spell'] or not spelled_by_office(self.ctx, locale)
        extra = g['extra'].get(own, []); out = []
        def hidden(i): return i['rule'] in s['ignored'] or (i['sev'] < 2 and not s['style']) or (i['word'] and not spell) or i['a'] < start
        extra = [i for i in extra if not hidden(i)]
        for i in extra + [i for i in a['issues'] if not hidden(i) and not any(i['a'] < x['b'] and i['b'] > x['a'] for x in extra)]:
            if i['word'] and text_at(text, i).lower() in g['terms']:
                continue
            e = SingleProofreadingError(); e.nErrorStart = i['a']; e.nErrorLength = max(1, i['b'] - i['a']); e.nErrorType = 2; e.aRuleIdentifier = i['rule']
            e.aShortComment = e.aFullComment = i['idn'] if lang == 'id' else i['en']; e.aSuggestions = tuple(i['fix'])
            e.aProperties = (prop('LineColor', 0x9A6B00 if i['sev'] < 2 or i['cat'] == 'tone' else 0x0B6E63),)
            out.append(e)
        return out


def text_at(text, i):
    return text.encode('utf-16-le', 'surrogatepass')[2 * i['a']:2 * i['b']].decode('utf-16-le', 'surrogatepass')


class Later(unohelper.Base, XCallback):
    def __init__(self, f): self.f = f
    def notify(self, data): self.f()


class Menu(unohelper.Base, XJobExecutor, XServiceInfo):
    def __init__(self, ctx, *a):
        self.ctx = ctx; self.sm = ctx.ServiceManager; shared(ctx)
    def getImplementationName(self): return MENU
    def supportsService(self, x): return x == MENU
    def getSupportedServiceNames(self): return (MENU,)
    def make(self, name): return self.sm.createInstanceWithContext(name, self.ctx)

    def trigger(self, what):
        try:
            {'periksa': self.check, 'bahasa': self.mark, 'status': self.status, 'setelan': self.settings}[what]()
        except Exception as x:
            self.box(type(x).__name__)                               # the kind of fault, never text from the document

    def document(self):
        d = self.make('com.sun.star.frame.Desktop').getCurrentComponent()
        if d and hasattr(d, 'supportsService') and d.supportsService('com.sun.star.text.TextDocument'):
            return d
        self.box(tr('nodoc'))

    def box(self, text, ask=False):
        """A message; with ask=True a question that answers True for yes."""
        if G.get('test') is not None:
            G['test'].append(text); return True
        f = self.make('com.sun.star.frame.Desktop').getCurrentFrame(); w = f.getContainerWindow() if f else None
        b = self.make('com.sun.star.awt.Toolkit').createMessageBox(w, uno.Enum('com.sun.star.awt.MessageBoxType', 'QUERYBOX' if ask else 'INFOBOX'), 3 if ask else 1, tr('title'), text)
        return b.execute() == (2 if ask else 1)

    def paragraphs(self, doc):
        it = doc.getFlatParagraphIterator(2, False); p = it.getFirstPara(); out = []
        while p:
            t = p.getText(); n = len(t); out.append((t, p.getPrimaryLanguageOfText(0, n) if n else Locale(), p)); p = it.getParaAfter(p)
        return out

    def usable(self):
        """Runtut is the checker for English and checking is on; asks to change what is in the way."""
        lm = self.make('com.sun.star.linguistic2.LinguServiceManager'); us = Locale('en', 'US', ''); now = lm.getConfiguredServices(PROOF, us)
        if IMPL not in now[:1]:
            if not self.box(tr('other', x=', '.join(now)) if now else tr('none'), True):
                return False
            for c in COUNTRIES:
                lm.setConfiguredServices(PROOF, Locale('en', c, ''), (IMPL,))
        p = self.make('com.sun.star.linguistic2.LinguProperties')
        if not (p.getPropertyValue('IsSpellAuto') and config(self.ctx, '/org.openoffice.Office.Linguistic/GrammarChecking', 'IsAutoCheck')):      # LinguProperties does not give the second one back
            if not self.box(tr('auto'), True):
                return False
            p.setPropertyValue('IsSpellAuto', True); p.setPropertyValue('IsGrammarAuto', True)
        if G['mesin'].state()['off']:
            if not self.box(tr('off_' + G['mesin'].state()['off']) + '\n\n' + tr('retry'), True):
                return False
            G['mesin'].retry(); again()
        return True

    def status(self):
        doc = self.document()
        if not doc or not self.usable():
            return
        s = G['mesin'].state(); out = [tr('loading') if s['running'] and not s['ready'] else tr('active', n=s['checked']) if s['checked'] else tr('idle')]
        if s['waiting'] and s['ready']:
            out.append(tr('waiting', n=s['waiting']))
        if s['skipped']:
            out.append(tr('skipped', n=s['skipped']))
        ps = [x for x in self.paragraphs(doc) if x[0].strip()]; other = sum(1 for x in ps if x[1].Language != 'en')
        if other:
            out.append(tr('lang', n=other, m=len(ps)))
        if G.get('last'):
            out.append(G['last'])
        self.box('\n\n'.join(out + [tr('limits')]))

    def check(self):
        doc = self.document()
        if not doc or not self.usable():
            return
        ps = [x for x in self.paragraphs(doc) if x[1].Language == 'en' and x[0].strip()]
        if not ps:
            if self.box(tr('noenglish'), True):
                self.mark(True)
            return
        send = [{'text': t} for t, l, p in ps]; bar = doc.getCurrentController().getFrame().createStatusIndicator(); bar.start(tr('checking'), 1); back = self.make('com.sun.star.awt.AsyncCallback')
        countries = [l.Country for t, l, p in ps]; most = max(set(countries), key=countries.count)

        def done(a):                                                 # comes from another thread: go back to the main one first
            back.addCallback(Later(lambda: self.finish(a, ps, bar)), None)
        if not G['mesin'].document(send, G['set']['field'], dialect(Locale('en', most, '')), done):
            bar.end(); self.box(tr('failed'))

    def finish(self, a, ps, bar):
        try:
            bar.end()
        except Exception:                                            # the document was closed in the meantime
            pass
        if not a:
            self.box(tr('failed')); return
        G['extra'] = {G['key'](ps[n][0]): i for n, i in enumerate(a['issues']) if i}; G['refs'] = {G['key'](ps[n][0]) for n in a['refs']}; G['terms'] = set(a['terms'])
        s = G['set']; n = sum(1 for l in a['issues'] for i in l if i['rule'] not in s['ignored'] and (i['sev'] > 1 or s['style']))
        G['last'] = tr('done', w=a['words'], n=len(ps), t=time.strftime('%H.%M' if G['ui'] else '%H:%M')); again()
        self.box('\n\n'.join([G['last'], tr('found', n=n) if n else tr('nofound')] + ([tr('skipped', n=a['long'])] if a['long'] else []) + [tr('again')]))

    def mark(self, all=False):
        doc = self.document()
        if not doc:
            return
        en = Locale('en', 'GB' if any(l.Country == 'GB' for t, l, p in self.paragraphs(doc) if l.Language == 'en') else 'US', '')
        sel = doc.getCurrentController().getSelection(); ranges = []
        if not all and sel and hasattr(sel, 'getCount'):
            ranges = [sel.getByIndex(i) for i in range(sel.getCount())]; ranges = [r for r in ranges if hasattr(r, 'getString') and r.getString()]
        if not ranges and not all and not self.box(tr('markall', x='English (' + ('UK' if en.Country == 'GB' else 'USA') + ')'), True):
            return
        undo = doc.getUndoManager(); undo.enterUndoContext('Runtut'); doc.lockControllers()
        try:
            for r in ranges:
                r.setPropertyValue('CharLocale', en)
            if not ranges:
                texts = [doc.getText()] + [doc.getFootnotes().getByIndex(i) for i in range(doc.getFootnotes().getCount())] + [doc.getEndnotes().getByIndex(i) for i in range(doc.getEndnotes().getCount())]
                while texts:
                    e = texts.pop().createEnumeration()
                    while e.hasMoreElements():
                        p = e.nextElement()
                        if p.supportsService('com.sun.star.text.TextTable'):
                            texts += [p.getCellByName(c) for c in p.getCellNames()]
                        elif p.supportsService('com.sun.star.text.Paragraph'):
                            p.setPropertyValue('CharLocale', en)
        finally:
            doc.unlockControllers(); undo.leaveUndoContext()

    def dialog(self):
        s = G['set']; m = self.make('com.sun.star.awt.UnoControlDialogModel'); m.Width, m.Height, m.Title, m.PositionX, m.PositionY = 230, 222, tr('settings'), 60, 40
        def add(kind, name, x, y, w, h, **p):
            c = m.createInstance('com.sun.star.awt.UnoControl' + kind + 'Model'); c.Name = name; c.PositionX, c.PositionY, c.Width, c.Height = x, y, w, h
            for k, v in p.items():
                setattr(c, k, v)
            m.insertByName(name, c); return c
        names = tuple(f[1 + G['ui']] for f in G['fields']); at = [f[0] for f in G['fields']].index(s['field']) if s['field'] in [f[0] for f in G['fields']] else 0
        add('FixedText', 'l1', 8, 8, 214, 9, Label=tr('field')); add('ListBox', 'field', 8, 18, 214, 13, Dropdown=True, LineCount=14, StringItemList=names, SelectedItems=(at,))
        add('FixedText', 'l2', 8, 36, 214, 9, Label=tr('explain')); add('ListBox', 'explain', 8, 46, 214, 13, Dropdown=True, StringItemList=('Bahasa Indonesia', 'English'), SelectedItems=(0 if (s['explain'] or ('id' if G['ui'] else 'en')) == 'id' else 1,))
        add('CheckBox', 'style', 8, 65, 214, 10, Label=tr('style'), State=int(s['style'])); add('CheckBox', 'spell', 8, 78, 214, 18, Label=tr('spell'), State=int(s['spell']), MultiLine=True)
        add('FixedText', 'l3', 8, 99, 214, 18, Label=tr('variant'), MultiLine=True)
        add('FixedText', 'l4', 8, 120, 214, 9, Label=tr('words')); add('Edit', 'words', 8, 130, 214, 52, MultiLine=True, VScroll=True, Text='\n'.join(s['words']))
        add('CheckBox', 'restore', 8, 187, 214, 10, Label=tr('restore', n=len(s['ignored'])), State=0, Enabled=bool(s['ignored']))
        add('Button', 'ok', 118, 203, 50, 14, Label=tr('ok'), PushButtonType=1, DefaultButton=True); add('Button', 'cancel', 172, 203, 50, 14, Label=tr('cancel'), PushButtonType=2)
        d = self.make('com.sun.star.awt.UnoControlDialog'); d.setModel(m); d.setVisible(False); d.createPeer(self.make('com.sun.star.awt.Toolkit'), None); return d, m

    def settings(self):
        d, m = self.dialog()
        try:
            if d.execute() == 1:
                self.apply(m)
        finally:
            d.dispose()

    def apply(self, m):
        s = G['set']; g = lambda n: m.getByName(n); s['field'] = G['fields'][g('field').SelectedItems[0]][0]; s['explain'] = 'en' if g('explain').SelectedItems[0] else 'id'
        s['style'] = bool(g('style').State); s['spell'] = bool(g('spell').State); s['words'] = sorted({w.strip() for w in g('words').Text.splitlines() if w.strip() and not w.startswith('#')}, key=str.lower)[:20000]
        if g('restore').State:
            s['ignored'] = []
        save(); G['mesin'].set_words(list(s['words'])); again()


g_ImplementationHelper = unohelper.ImplementationHelper()
g_ImplementationHelper.addImplementation(Pemeriksa, IMPL, (PROOF,))
g_ImplementationHelper.addImplementation(Menu, MENU, (MENU,))
