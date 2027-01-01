# The extension in a real LibreOffice whose user folder has an unusual name, as with an unusual user name:
# python3 libreoffice/test/folder.py <file.oxt> [folder of soffice]     Needs the Python of LibreOffice (module uno) and an ordinary user.
# Each case installs, checks, keeps a setting, starts the engine again, and removes the extension.
import os, shutil, subprocess, sys, tempfile, time
import uno
from com.sun.star.lang import Locale
NAMES = sys.argv[3:] or ['Nama Orang', "O'Brien & Sons (1)", 'José Ñandú #1 100%', '山田 太郎', 'a,b;c=d+e', 'x%20y%41', 'Jalur ' + 'panjang ' * 5]
oxt = os.path.abspath(sys.argv[1]); bin_ = sys.argv[2] if len(sys.argv) > 2 else ''; WIN = os.name == 'nt'
prog = lambda n: os.path.join(bin_, n + ('.com' if WIN and n == 'unopkg' else '.exe' if WIN else '')) if bin_ else n
base = tempfile.mkdtemp(prefix='runtut-nama-'); count = 0; bad = 0
sys.stdout.reconfigure(encoding='utf-8')


def ok(what, yes, info=''):
    global count, bad; count += 1
    if not yes:
        bad += 1; print('FAILED', what, info, flush=True)


def until(f, s=20):
    end = time.time() + s
    while time.time() < end:
        x = f()
        if x:
            return x
        time.sleep(.2)
    return f()


for n, name in enumerate(NAMES):
    home = os.path.join(base, name.strip()); os.mkdir(home); U = '-env:UserInstallation=' + uno.systemPathToFileUrl(os.path.join(home, 'LibreOffice')); before = bad; p = None
    run = lambda *a: subprocess.run([prog('unopkg'), *a, U], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
    try:
        r = run('add', '--suppress-license', oxt); ok('install', r.returncode == 0, r.stderr[-300:])
        pipe = 'runtut-nama-%d-%d' % (os.getpid(), n); p = subprocess.Popen([prog('soffice'), '--headless', '--norestore', U, '--accept=pipe,name=%s;urp;' % pipe], stderr=subprocess.DEVNULL)
        local = uno.getComponentContext(); res = local.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', local)

        def connect():
            try:
                return res.resolve('uno:pipe,name=%s;urp;StarOffice.ComponentContext' % pipe)
            except Exception:
                return None
        ctx = until(connect, 60); make = lambda s: ctx.ServiceManager.createInstanceWithContext(s, ctx); US = Locale('en', 'US', '')
        where = uno.fileUrlToSystemPath(ctx.getValueByName('/singletons/com.sun.star.deployment.PackageInformationProvider').getPackageLocation('id.runtut.libreoffice')); ok('installed in that folder', name.strip() in where, where)
        S = make('id.runtut.Pemeriksa'); found = lambda t: [t[e.nErrorStart:e.nErrorStart + e.nErrorLength] for e in S.doProofreading('1', t, US, 0, len(t), ()).aErrors]
        ok('checks', until(lambda: found('We has collected datas from 30 people.')) == ['has', 'datas'], found('We has collected datas from 30 people.'))
        # the menu and the settings, in this process: the same files, a second engine
        home_path = [where, os.path.join(where, 'pythonpath')]; sys.path[:0] = home_path; sys.dont_write_bytecode = True
        for m in ('runtut_lo', 'runtut_mesin'):
            sys.modules.pop(m, None)
        import runtut_lo as L
        doc = make('com.sun.star.frame.Desktop').loadComponentFromURL('private:factory/swriter', '_blank', 0, ()); doc.StyleFamilies.getByName('ParagraphStyles').getByName('Standard').CharLocale = US
        doc.Text.setString('We has data.\rPrices rose again (Jones, 2019).\rReferences\rSmith, J. (2020). Prices. Journal, 3(2), 4–5.')
        menu = L.Menu(ctx); said = L.G['test'] = []; menu.document = lambda: doc; menu.check(); ok('whole document', until(lambda: any('Checked at' in s for s in said), 30), said)
        d, m = menu.dialog(); m.getByName('words').Text = 'zorbal\n'; menu.apply(m); d.dispose(); f = os.path.join(L.G['user'], 'setelan.json')
        ok('settings are kept there', name.strip() in f and 'zorbal' in open(f, encoding='utf-8').read(), f)
        M = L.G['mesin']; M.stop(); ok('the engine starts again', until(lambda: M.paragraph('He go home.', [], [], 'general', 'us')) is not None); M.stop(); del sys.path[:2]
        doc.close(True)
        try:
            make('com.sun.star.frame.Desktop').terminate()
        except Exception:                                            # the bridge ends with the program
            pass
        try:
            p.wait(20)
        except subprocess.TimeoutExpired:
            p.kill(); p.wait(10)
        time.sleep(1); r = run('remove', 'id.runtut.libreoffice'); ok('remove', r.returncode == 0, r.stderr[-300:]); r = run('list'); ok('not listed any more', r.returncode == 0 and 'runtut' not in r.stdout, r.stdout)
        ok('its files go at the next start', until(lambda: not os.path.exists(where), 5), where)
    except Exception as x:
        import traceback; traceback.print_exc(); ok('fault', False, repr(x))
        if p and p.poll() is None:
            p.kill()
    print('%s  %s' % ('passed    ' if bad == before else 'NOT PASSED', name), flush=True)
shutil.rmtree(base, ignore_errors=True)
print('libreoffice folders: %d checks, %d failed' % (count, bad)); sys.stdout.flush(); os._exit(bool(bad))
