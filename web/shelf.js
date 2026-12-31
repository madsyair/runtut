// Earlier drafts and waiting requests, each in a place of its own in the storage of the browser ("name-id"), so that two tabs never write over each other's entries.
// What is not stored, because keeping is off or the storage is full, lives in `page` and counts in the same way as long as the page is open.
export function shelf(name, keeping, good, storage = () => localStorage) {
  const page = new Map(), pre = name + '-', parse = s => { try { const v = JSON.parse(s); return good(v) ? v : null; } catch { return null; } };
  const keys = () => { try { const s = storage(); return Array.from({ length: s.length }, (_, i) => s.key(i)).filter(k => k?.startsWith(pre)); } catch { return []; } };
  const seen = new Map(), get = k => { let s; try { s = storage().getItem(k); } catch { return null; } const c = seen.get(k); if (c && c[0] === s) return c[1]; const v = parse(s); seen.set(k, [s, v]); return v; }, set = (id, v) => { try { storage().setItem(pre + id, JSON.stringify(v)); return true; } catch { return false; } }, cut = id => { seen.delete(pre + id); try { storage().removeItem(pre + id); } catch { /* nothing is stored there */ } };
  const api = {
    is: k => typeof k === 'string' && k.startsWith(pre), id: k => k.slice(pre.length), lost: () => page.size > 0,
    all: () => { const M = new Map(page); if (keeping()) for (const k of keys()) { const v = get(k); if (v && !M.has(api.id(k))) M.set(api.id(k), v); } return [...M].map(([id, v]) => ({ ...v, id })).sort((a, b) => (b.t || 0) - (a.t || 0)); },
    put: (id, v) => { if (keeping() && set(id, v)) { page.delete(id); return true; } page.set(id, v); return false; },
    del: id => { page.delete(id); cut(id); },
    on: () => { for (const [id, v] of [...page]) api.put(id, v); },                                                        // keeping goes on: what this page holds is stored
    off: () => { for (const k of keys()) { const v = get(k); if (v && !page.has(api.id(k))) page.set(api.id(k), v); cut(api.id(k)); } },      // keeping goes off: nothing stays stored, nothing is lost here
    gone: e => { if (e.newValue === null && !keeping()) { const v = parse(e.oldValue); if (v && !page.has(api.id(e.key))) page.set(api.id(e.key), v); } },      // another tab turned keeping off
    wipe: () => { page.clear(); for (const k of keys()) cut(api.id(k)); }, forget: () => page.clear(),
  };
  return api;
}
