# Tests the extension in a real, headless LibreOffice:  python3 libreoffice/test/uji.py dist/libreoffice/Runtut-<version>-linux-x64.oxt
# Needs the Python that has the "uno" module, and an ordinary user (unopkg refuses root). The menu code runs in this process, over the UNO bridge.
import os, shutil, signal, subprocess, sys, tempfile, time
import uno
from com.sun.star.lang import Locale
oxt = os.path.abspath(sys.argv[1]); T = tempfile.mkdtemp(prefix='runtut-uji-'); U = '-env:UserInstallation=file://' + T + '/profil'; bad = []; count = 0


def ok(name, x, info=''):
    global count; count += 1
    if not x:
        bad.append(name); print('GAGAL', name, info)


def until(f, s=15):
    end = time.time() + s
    while time.time() < end:
        x = f()
        if x:
            return x
        time.sleep(.1)
    return f()


def office():
    p = subprocess.Popen(['soffice', '--headless', '--norestore', U, '--accept=pipe,name=runtut-uji;urp;'], stderr=subprocess.DEVNULL, start_new_session=True)
    r = uno.getComponentContext().ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', uno.getComponentContext())
    for i in range(100):
        try:
            return p, r.resolve('uno:pipe,name=runtut-uji;urp;StarOffice.ComponentContext')
        except Exception:
            time.sleep(.3)
    sys.exit('LibreOffice did not start')


r = subprocess.run(['unopkg', 'add', U, '--suppress-license', oxt], capture_output=True, text=True); ok('install', r.returncode == 0, r.stderr)
p, ctx = office()
try:
    sm = ctx.ServiceManager; make = lambda n: sm.createInstanceWithContext(n, ctx); US = Locale('en', 'US', ''); GB = Locale('en', 'GB', ''); ID = Locale('id', 'ID', '')
    lm = make('com.sun.star.linguistic2.LinguServiceManager'); PROOF = 'com.sun.star.linguistic2.Proofreader'
    ok('registered', lm.getConfiguredServices(PROOF, US)[:1] == ('id.runtut.Pemeriksa',), lm.getConfiguredServices(PROOF, US))
    S = make('id.runtut.Pemeriksa'); ask = lambda t, l=US, props=(), start=0: S.doProofreading('1', t, l, start, len(t), props)
    until(lambda: ask('We has data.').aErrors); R = lambda t, *a: [(t.encode('utf-16-le')[2 * e.nErrorStart:2 * (e.nErrorStart + e.nErrorLength)].decode('utf-16-le'), e.aSuggestions[:1]) for e in ask(t, *a).aErrors]
    ok('finds', R('We has collected datas from 30 people.') == [('has', ('have',)), ('datas', ('data',))], R('We has collected datas from 30 people.'))
    ok('positions after an astral letter', ('has', ('have',)) in R('\U0001D6FC We has data.'), R('\U0001D6FC We has data.'))
    ok('type of mark', all(e.nErrorType == 2 for e in ask('We has data.').aErrors))
    x = ask('We has data. She go home.'); ok('whole paragraph in one answer', x.nStartOfNextSentencePosition == 25 and x.nBehindEndOfSentencePosition == 25 and len(x.aErrors) == 2, x)
    ok('reference entry is left alone', R('Smith, J. (2020). We has data. Journal of Things, 3(2), 4–5.') == [])
    ok('empty text', ask('').aErrors == () and ask('   ').aErrors == ()); ok('no spelling marks beside the speller of LibreOffice, or marks without it', bool(R('The houshold is large.')) != lm.getSpellChecker().hasLocale(US))
    t = time.time(); x = ask('(a ' * 30000); ok('very long paragraph is skipped at once', x.aErrors == () and time.time() - t < .5, time.time() - t)
    t = time.time(); [ask('Paragraph number %d are here and we has data.' % i) for i in range(200)]; t = time.time() - t; ok('200 paragraphs under 8 s', t < 8, t)
    S.ignoreRule('PronounVerbAgreement', US); rule = ask('He go home.'); ok('ignored rule', rule.aErrors == ()); S.resetIgnoreRules(); ok('rules restored', len(ask('He go home.').aErrors) == 1)

    # a document with a note, a field, a table, Indonesian text and a reference list
    doc = make('com.sun.star.frame.Desktop').loadComponentFromURL('private:factory/swriter', '_blank', 0, ()); doc.StyleFamilies.getByName('ParagraphStyles').getByName('Standard').CharLocale = US
    text = doc.Text; cur = text.createTextCursor(); br = lambda: text.insertControlCharacter(text.End, 0, False); put = lambda s: text.insertString(text.End, s, False)
    put('We has data'); note = doc.createInstance('com.sun.star.text.Footnote'); text.insertTextContent(text.End, note, False); note.setString('The note are short, and she go home.'); put(' and he go home.'); br()
    put('Table '); f = doc.createInstance('com.sun.star.text.TextField.PageNumber'); f.NumberingType = 4; text.insertTextContent(text.End, f, False); put(' shows the colour of the irigators.'); br()
    put('The irigators use the color.'); br(); put('The irigators work (Smith, 2020; Jones, 2019).'); br()
    tab = doc.createInstance('com.sun.star.text.TextTable'); tab.initialize(1, 2); text.insertTextContent(text.End, tab, False); tab.getCellByName('A1').setString('She go home.')
    put('Kami mengumpulkan data dari rumah tangga.'); br(); put('References'); br(); put('Smith, J. (2020). We has datas. Journal, 3(2), 4–5.')
    home = uno.fileUrlToSystemPath(ctx.getValueByName('/singletons/com.sun.star.deployment.PackageInformationProvider').getPackageLocation('id.runtut.libreoffice'))
    sys.path[:0] = [home, home + '/pythonpath']; sys.dont_write_bytecode = True; import runtut_lo as L
    menu = L.Menu(ctx); said = L.G['test'] = []; menu.document = lambda: doc
    ps = menu.paragraphs(doc); ok('all paragraphs, note and table included', any('note' in a for a, b, c in ps) and any(a == 'She go home.' for a, b, c in ps), [a for a, b, c in ps])
    P = L.Pemeriksa(ctx); mine = lambda t, props=(): [(L.text_at(t, {'a': e.nErrorStart, 'b': e.nErrorStart + e.nErrorLength}), e.aRuleIdentifier) for e in P.doProofreading('1', t, US, 0, len(t), props).aErrors]
    first = ps[[i for i, a in enumerate(ps) if a[0].startswith('We has')][0]][0]; until(lambda: mine(first)); ok('around a note', [a for a, b in mine(first)] == ['has', 'go'], (first, mine(first)))
    menu.check(); until(lambda: any('Checked at' in s for s in said)); ok('document check answers', any('Checked at' in s for s in said), said)
    line = [a for a, b, c in ps if a.startswith('Table')][0]; ok('spelling variant across the document', ('colour', 'variant') in mine(line), mine(line)); ok('a repeated unknown word is a term', 'irigators' not in str(mine(line)), mine(line))
    cite = [a for a, b, c in ps if 'Jones' in a][0]; ok('citation without a reference', any('Jones' in a for a, b in mine(cite)), mine(cite)); ref = [a for a, b, c in ps if 'We has datas' in a][0]; ok('reference list is left alone', mine(ref) == [], mine(ref))
    # an accepted suggestion keeps the other marks of the paragraph; another document keeps its own
    both = 'The colour of this sample was recorded in the first survey (Jones, 2019), and it was compared with the reports of Lee (2021).'; D = lambda *a: L.whole(*a[:2], L.G['key'](a[1]))[0]
    e = {'uid': 'A', 'keys': {L.G['key'](both)}, 'extra': {L.G['key'](both): [{'a': 4, 'b': 10, 'rule': 'variant'}, {'a': 60, 'b': 71, 'rule': 'cite-missing'}]}, 'refs': set(), 'terms': {'zorbals'}, 'last': ''}; e['old'] = [(both.encode('utf-16-le'), e['extra'][L.G['key'](both)])]
    L.G['docs'].append(e); ok('marks of the document', len(D('77', both)) == 2); step = both.replace('colour', 'color'); ok('kept after a change', D('77', step) == [{'a': 59, 'b': 70, 'rule': 'cite-missing'}], D('77', step))
    step = step.replace('was recorded', 'were recorded'); ok('and after the next', [i['a'] for i in D('77', step)] == [60], D('77', step)); ok('not in another document', D('78', step) == [] and L.whole('78', 'The zorbals were counted in that document only once.', 'x')[2] == ()); L.G['docs'].remove(e)
    ok('odd settings files', L.valid(None, ['general']) == L.valid([], ['general']) == L.DEFAULT and L.valid({'words': [1, None, 'a'], 'field': 'x', 'explain': 'zz'}, ['general']) == dict(L.DEFAULT, words=['a']))
    menu.mark(True); langs = {b.Language for a, b, c in menu.paragraphs(doc) if a.strip()}; ok('mark as English', langs == {'en'}, langs)
    doc.UndoManager.undo(); langs = {b.Language for a, b, c in menu.paragraphs(doc) if a.strip()}; ok('one undo takes it back', 'en' in langs, langs)
    said.clear(); menu.status(); ok('status', 'Active' in said[-1] and 'without internet' in said[-1], said)
    d, m = menu.dialog(); m.getByName('field').SelectedItems = (3,); m.getByName('explain').SelectedItems = (0,); m.getByName('words').Text = 'irigator\nSmithian\n'; menu.apply(m); d.dispose()
    ok('settings are kept', '"economics"' in open(L.G['user'] + '/setelan.json').read() and 'We has' not in open(L.G['user'] + '/setelan.json').read()); until(lambda: mine('He go home.'))
    ok('explanations in Indonesian', 'tidak sesuai' in P.doProofreading('1', 'He go home.', US, 0, 11, ()).aErrors[0].aFullComment)

    doc.setPropertyValue('RecordChanges', True); said.clear(); menu.status(); ok('recorded changes are named', 'recorded changes' in said[-1], said); doc.setPropertyValue('RecordChanges', False)
    two = make('com.sun.star.frame.Desktop').loadComponentFromURL('private:factory/swriter', '_blank', 0, ()); two.StyleFamilies.getByName('ParagraphStyles').getByName('Standard').CharLocale = ID; two.Text.setString('The colour of the sample was red.\nThe color of the other sample was blue.')
    menu.document = lambda: two; said.clear(); n = len(L.G['docs']); menu.check(); ok('the check goes on after “mark as English”', until(lambda: any('Checked at' in s for s in said)) and len(L.G['docs']) == n + 1, said); two.close(True); menu.document = lambda: doc
    # two versions that share a long paragraph, and a document that is opened again
    same = 'This paragraph is the same in both versions of the manuscript, word for word.'; tail = '\nReferences\nSmith, J. (2020). Prices. Journal, 3(2), 4–5.\nLee, K. (2021). Wages. Journal, 3(2), 6–7.'; new = lambda t: (lambda d: (setattr(d.StyleFamilies.getByName('ParagraphStyles').getByName('Standard'), 'CharLocale', US), d.Text.setString(t.replace(chr(10), chr(13))), d)[2])(make('com.sun.star.frame.Desktop').loadComponentFromURL('private:factory/swriter', '_blank', 0, ()))
    def run(d):
        said.clear(); menu.document = lambda: d; menu.check(); until(lambda: any('Checked at' in s for s in said))
    marks = lambda n, t: [e.aRuleIdentifier for e in P.doProofreading(n, t, US, 0, len(t), ()).aErrors]; line1, line2 = 'Prices rose again (Smith, 2020).', 'Wages were first studied in a rural district (Jones, 2019).'
    one = new(same + '\n' + line1 + tail); run(one); marks('91', same); two = new(same + '\n' + line2 + tail); marks('92', same); run(two); ok('a new finding in the second version is marked', 'cite-missing' in marks('92', line2), marks('92', line2)); one.close(True)
    two.Text.setString((same + '\n' + line2 + tail + '\nJones, K. (2019). Farms. Journal, 4(1), 7–9.').replace(chr(10), chr(13))); run(two); marks('92', same); ok('a solved finding goes', 'cite-missing' not in marks('92', line2), marks('92', line2)); two.close(True); menu.document = lambda: doc
    joint = 'The estimator is known to be efficient under weak conditions (Jones, 2019).'; a = new('Only the first version of the manuscript has this long opening paragraph.\n' + joint + tail + '\nJones, K. (2019). Farms. Journal, 4(1), 7–9.'); run(a); b = new('Only the second version of the manuscript has this other opening paragraph.\n' + joint + tail); run(b)
    marks('93', joint); marks('94', joint); ok('a shared paragraph has no finding of the other version', 'cite-missing' not in marks('93', joint), marks('93', joint)); marks('93', 'Only the first version of the manuscript has this long opening paragraph.'); marks('94', 'Only the second version of the manuscript has this other opening paragraph.'); ok('each version keeps its own findings', 'cite-missing' not in marks('93', joint) and 'cite-missing' in marks('94', joint), (marks('93', joint), marks('94', joint))); a.close(True); b.close(True); menu.document = lambda: doc
    limits = open('/proc/%d/limits' % L.G['mesin'].proc.pid).read(); ok('no core file', any(l.startswith('Max core file size') and l.split()[4] == l.split()[5] == '0' for l in limits.splitlines()))

    # the engine dies
    M = L.G['mesin']; fired = []; M.again = lambda: fired.append(1); M.stop(); t = time.time(); ok('the first paragraph waits for the engine', (M.paragraph('Start again, he go home.', [], [], 'general', 'us') or {}).get('issues'), time.time() - t); until(lambda: M.state()['ready'])
    os.kill(M.proc.pid, signal.SIGKILL); until(lambda: not M.proc); ok('starts again by itself', until(lambda: M.paragraph('After it stopped, he go home.', [], [], 'general', 'us')) is not None)
    os.kill(M.proc.pid, signal.SIGSTOP); s = M.proc.pid; t = time.time(); M.paragraph('Now it hangs.', [], [], 'general', 'us'); ok('waits half a second at most', time.time() - t < .8); ok('a hanging engine is replaced', until(lambda: not M.proc or M.proc.pid != s, 9)); ok('the paragraph is not tried again', (M.paragraph('Now it hangs.', [], [], 'general', 'us') or {}).get('skip') == 'long'); ok('LibreOffice is asked to check again', until(lambda: fired))
    M.stop(); before = subprocess.run(['pgrep', '-cf', T], capture_output=True, text=True).stdout
    make('com.sun.star.frame.Desktop').terminate() if not doc.close(True) else None
except Exception as x:
    import traceback; traceback.print_exc(); bad.append('fault')
finally:
    time.sleep(1); alive = p.poll() is None
    try:
        p.wait(8)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)
    time.sleep(1); left = subprocess.run(['pgrep', '-af', 'mesin.mjs'], capture_output=True, text=True).stdout; ok('no engine is left behind', T not in left, left); shutil.rmtree(T, ignore_errors=True)
print('libreoffice: %d checks, %d failed' % (count, len(bad))); sys.exit(bool(bad))
