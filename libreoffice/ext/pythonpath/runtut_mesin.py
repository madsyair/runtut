# Keeps the Runtut engine (a Node.js process) running and remembers its answers. Knows nothing about LibreOffice.
# Manuscript text is only sent to that process: it is never logged, stored or written, and the answers are kept under a hash.
import collections, hashlib, json, os, queue, shutil, stat, subprocess, sys, threading, time

WAIT, WAIT_LOAD, LIMIT, LIMIT_DOC, LIMIT_LOAD, IDLE, RESTARTS, LONGEST = 0.4, 6.0, 5.0, 120.0, 40.0, 900.0, 3, 10000


def key(*parts):
    return hashlib.sha256(json.dumps(parts).encode('utf-8', 'surrogatepass')).hexdigest()


def u16(s):
    return len(s.encode('utf-16-le', 'surrogatepass')) // 2


class Mesin:
    def __init__(self, folder, spare, again=lambda: None):
        self.folder, self.spare, self.again = os.path.realpath(folder), spare, again
        self.lock = threading.RLock()
        self.proc = None; self.ready = False; self.off = None; self.failures = 0; self.number = 0
        self.pending = collections.OrderedDict(); self.cache = collections.OrderedDict(); self.bad = set()
        self.since = self.used = 0.0; self.fire_at = None; self.words = []; self.seen = set(); self.skipped = set()
        threading.Thread(target=self._watch, daemon=True).start()

    # ---- the process ----
    def _node(self):
        exe = os.path.join(self.folder, 'node.exe' if os.name == 'nt' else 'node')
        if os.name != 'nt' and not os.access(exe, os.X_OK):          # LibreOffice unpacks extensions without the executable bit
            try:
                os.chmod(exe, os.stat(exe).st_mode | stat.S_IXUSR | stat.S_IRUSR)
            except OSError:                                          # installed for all users, read only: keep a copy of our own
                own = os.path.join(self.spare, 'node-' + key(exe, os.path.getsize(exe))[:12])
                if not os.path.isfile(own) or os.path.getsize(own) != os.path.getsize(exe):
                    os.makedirs(self.spare, mode=0o700, exist_ok=True); part = '%s.%d' % (own, os.getpid())
                    try:
                        shutil.copyfile(exe, part); os.chmod(part, 0o700); os.replace(part, own)
                    finally:
                        if os.path.exists(part):                     # the disk is full
                            os.remove(part)
                for old in os.listdir(self.spare):                   # copies of earlier versions, about 120 MB each
                    if old.startswith('node-') and old != os.path.basename(own):
                        try:
                            os.remove(os.path.join(self.spare, old))
                        except OSError:
                            pass
                exe = own
        return exe

    def _start(self):                                                # with the lock held
        if self.proc or self.off:
            return
        env = {k: os.environ[k] for k in ('SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP') if k in os.environ} if os.name == 'nt' else {}
        more = {'creationflags': 0x08000000} if os.name == 'nt' else {}       # no console window
        try:
            self.proc = subprocess.Popen(
                [self._node(), '--permission', '--allow-fs-read=' + self.folder, '--max-old-space-size=1024', os.path.join(self.folder, 'mesin.mjs')],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, cwd=self.folder, env=env, close_fds=True, **more)
        except OSError:
            self.off = 'start'; return
        try:                                                         # Linux: no memory image on the disk if the process crashes
            import resource; resource.prlimit(self.proc.pid, resource.RLIMIT_CORE, (0, 0))
        except (ImportError, AttributeError, OSError, ValueError):
            pass
        self.ready = False; self.since = self.used = time.monotonic(); out = queue.Queue()
        self.out = out
        threading.Thread(target=self._write, args=(self.proc, out), daemon=True).start()
        threading.Thread(target=self._read, args=(self.proc,), daemon=True).start()

    @staticmethod
    def _write(proc, out):
        try:
            while True:
                line = out.get()
                if line is None:
                    break
                proc.stdin.write(line); proc.stdin.flush()
        except (OSError, ValueError):
            pass
        try:
            proc.stdin.close()
        except (OSError, ValueError):
            pass

    def _read(self, proc):
        try:
            for line in proc.stdout:
                try:
                    a = json.loads(line)
                except ValueError:
                    continue
                self._answer(proc, a)
        except (OSError, ValueError):
            pass
        self._ended(proc)

    def _answer(self, proc, a):
        with self.lock:
            if proc is not self.proc:
                return
            self.since = time.monotonic()
            if a.get('ready'):
                self.ready = True
                self._send({'do': 'words', 'words': self.words}, None, LIMIT, first=True)
                for p in self.pending.values():
                    if p['line']:
                        self.out.put(p['line']); p['line'] = None
                return
            p = self.pending.pop(a.get('id'), None)
            if not p:
                return
            self.failures = 0
            if a.get('error') and p['key']:
                self.bad.add(p['key'])
            elif p['key']:
                self.cache[p['key']] = a
                while len(self.cache) > 5000:
                    self.cache.popitem(last=False)
            if p['late']:
                self.fire_at = time.monotonic() + .3
        p['event'].set()
        if p['done']:
            p['done'](None if a.get('error') else a)

    def _send(self, req, k, limit, done=None, first=False):          # with the lock held
        self.number += 1; req = dict(req, id=self.number)
        line = (json.dumps(req) + '\n').encode('ascii')              # ASCII: UTF-16 positions and lone surrogates survive
        if not self.pending:
            self.since = time.monotonic()
        p = {'key': k, 'event': threading.Event(), 'limit': limit, 'late': False, 'done': done, 'line': None if self.ready else line}
        self.pending[self.number] = p; self.used = time.monotonic()
        if self.ready:
            self.out.put(line)
        if first:
            self.pending.move_to_end(self.number, last=False)
        return p

    def _ended(self, proc):                                          # crashed, killed or stopped
        with self.lock:
            if proc is not self.proc:
                return
            lost = list(self.pending.values()); self.pending.clear(); self.proc = None; was, self.ready = self.ready, False
            self.out.put(None)
            if lost or not was:
                self.failures += 1
                if lost and was and lost[0]['key']:
                    self.bad.add(lost[0]['key'])                     # the text it stopped on is not tried again
                if self.failures >= RESTARTS:
                    self.off = 'crash'
            if lost and not self.off:
                self.fire_at = time.monotonic() + .3                 # the others are asked for again
        for p in lost:
            p['event'].set()
            if p['done']:
                p['done'](None)
        try:
            proc.kill()
        except OSError:
            pass
        proc.wait()

    def _watch(self):
        while True:
            time.sleep(.2); proc = None; fire = False; now = time.monotonic()
            with self.lock:
                if self.proc:
                    if self.pending or not self.ready:
                        if now - self.since > (next(iter(self.pending.values()))['limit'] if self.ready else LIMIT_LOAD):
                            proc = self.proc
                    elif now - self.used > IDLE:
                        proc = self.proc
                if self.fire_at and now > self.fire_at:
                    self.fire_at = None; fire = True
            if proc:
                try:
                    proc.kill()                                      # _read sees the end and cleans up
                except OSError:
                    pass
            if fire:
                try:
                    self.again()
                except Exception:
                    pass

    # ---- for the caller ----
    def paragraph(self, text, notes, fields, field, dialect):
        """The findings now, or None when they will come later (then again() is called)."""
        k = key(text, notes, fields, field, dialect)
        with self.lock:
            if u16(text) > LONGEST or k in self.bad:
                self.skipped.add(k); return {'issues': [], 'skip': 'long'}
            if k in self.cache:
                self.cache.move_to_end(k); self.seen.add(k); return self.cache[k]
            if self.off:
                return None
            self._start()
            if self.off:
                return None
            p = next((p for p in self.pending.values() if p['key'] == k), None) or self._send(
                {'do': 'para', 'text': text, 'notes': notes, 'fields': fields, 'field': field, 'dialect': dialect}, k, LIMIT)
            loading = not self.ready; wait = WAIT
            if loading:                                              # once, a few seconds: the spelling dialog (F7) does not ask a second time
                wait = max(0.0, self.since + WAIT_LOAD - time.monotonic())
        p['event'].wait(wait)
        with self.lock:
            if k in self.cache:
                self.seen.add(k); return self.cache[k]
            if k in self.bad:
                self.skipped.add(k)
            p['late'] = True
        return None

    def document(self, paras, field, dialect, done):
        with self.lock:
            self._start()
            if self.off:
                return False
            self._send({'do': 'doc', 'paras': paras, 'field': field, 'dialect': dialect}, None, LIMIT_DOC, done)
        return True

    def set_words(self, words):
        with self.lock:
            if words == self.words:
                return
            self.words = words; self.cache.clear()
            if self.ready:
                self._send({'do': 'words', 'words': words}, None, LIMIT)

    def retry(self):
        with self.lock:
            self.off = None; self.failures = 0; self.bad.clear(); self.skipped.clear(); self._start()

    def state(self):
        with self.lock:
            return {'off': self.off, 'ready': self.ready, 'running': bool(self.proc), 'checked': len(self.seen), 'skipped': len(self.skipped), 'waiting': sum(1 for p in self.pending.values() if p['key'])}

    def stop(self):
        with self.lock:
            proc, self.proc, self.ready = self.proc, None, False; self.pending.clear()
            if proc:
                self.out.put(None)
        if proc:
            try:
                proc.wait(1)
            except subprocess.TimeoutExpired:
                proc.kill(); proc.wait()
