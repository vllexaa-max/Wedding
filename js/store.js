// Holds the plan, saves it on this device, and keeps it in step with the shared
// copy when the page is opened as a Claude artifact (one document per table,
// guest and rule, so two people editing do not overwrite each other).
import { defaultState, normalize } from './model.js';

const KEY = 'eckartsau-seating-v1';
const COLLS = ['tables', 'guests', 'rules'];

export const store = {
  state: load(),
  // 'device' = saved in this browser only, 'shared' = also in the shared copy,
  // 'connecting', 'readonly' = shared copy refuses our writes, 'offline'.
  sync: 'device',
  undo: [],
  change, begin, commit, undoLast, subscribe, replaceAll,
};

const listeners = new Set();
function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(why) { for (const fn of listeners) fn(why); }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { /* no storage here: start from the default room */ }
  return defaultState();
}

let saveTimer = 0;
function saveLocal() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(store.state)); } catch (e) { /* ignore */ }
  }, 250);
}

// begin() remembers the plan for Undo; commit() saves and redraws.
function begin() {
  store.undo.push(JSON.stringify(store.state));
  if (store.undo.length > 30) store.undo.shift();
}
function commit() {
  saveLocal();
  markDirty();
  emit('local');
}
function change(fn) { begin(); const out = fn(store.state); commit(); return out; }
function undoLast() {
  const prev = store.undo.pop();
  if (!prev) return false;
  store.state = normalize(JSON.parse(prev));
  commit();
  return true;
}
function replaceAll(next) { begin(); store.state = normalize(next); commit(); }

/* ---------- shared copy ---------- */

let db = null;
let adopted = false;              // first full answer from the shared copy is in
const known = { tables: new Map(), guests: new Map(), rules: new Map(), layout: null }; // what we last saw or sent
const dirty = new Set();          // 'tables/t1', 'plan/layout'
const first = { tables: null, guests: null, rules: null, layout: undefined };
let flushTimer = 0, flushing = false;

const body = (item) => { const { id, ...rest } = item; return rest; };
// Key order must not matter: the shared copy may hand fields back in another order.
const sig = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v));

function markDirty() {
  if (!adopted) return;
  const s = store.state;
  for (const c of COLLS) {
    const ids = new Set();
    for (const item of s[c]) {
      ids.add(item.id);
      const j = sig(body(item));
      if (known[c].get(item.id) !== j) { known[c].set(item.id, j); dirty.add(c + '/' + item.id); }
    }
    for (const id of [...known[c].keys()]) {
      if (!ids.has(id)) { known[c].delete(id); dirty.add(c + '/' + id); }
    }
  }
  const lj = sig(s.layout);
  if (known.layout !== lj) { known.layout = lj; dirty.add('plan/layout'); }
  if (dirty.size) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 500); }
}

async function flush() {
  if (!db || flushing || store.sync === 'readonly') return;
  flushing = true;
  let failed = false;
  const keys = [...dirty];
  const one = async (key) => {
    const [c, id] = key.split('/');
    const item = c === 'plan' ? store.state.layout : store.state[c].find((x) => x.id === id);
    const sent = item ? sig(c === 'plan' ? item : body(item)) : null;
    try {
      if (item) await db.doc(key).set(JSON.parse(sent)); else await db.doc(key).delete();
      const now = c === 'plan' ? store.state.layout : store.state[c].find((x) => x.id === id);
      const cur = now ? sig(c === 'plan' ? now : body(now)) : null;
      if (cur === sent) dirty.delete(key);
    } catch (e) {
      failed = true;
      if (e && e.code === 'invalid_argument') setSync('readonly');
      else if (e && e.code === 'quota_exceeded') setSync('offline');
    }
  };
  for (let i = 0; i < keys.length && store.sync !== 'readonly'; i += 4) {
    await Promise.all(keys.slice(i, i + 4).map(one));
  }
  flushing = false;
  if (store.sync === 'readonly') return;
  if (!failed && store.sync !== 'shared') setSync('shared');
  if (dirty.size) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, failed ? 4000 : 300); }
}

function setSync(v) { if (store.sync !== v) { store.sync = v; emit('sync'); } }

function adoptIfReady() {
  if (adopted || COLLS.some((c) => first[c] === null) || first.layout === undefined) return;
  adopted = true;
  clearTimeout(slowTimer);
  const empty = COLLS.every((c) => first[c].size === 0) && first.layout === null;
  if (!empty) {
    // The shared copy wins over whatever this device had.
    const next = { layout: first.layout || store.state.layout };
    for (const c of COLLS) next[c] = [...first[c]].map(([id, data]) => ({ ...data, id }));
    store.state = normalize(next);
    store.undo.length = 0;
    for (const c of COLLS) known[c] = new Map(store.state[c].map((x) => [x.id, sig(body(x))]));
    known.layout = sig(store.state.layout);
    saveLocal();
    emit('remote');
  }
  // An empty shared copy is filled by the first edit, never on load.
  setSync('shared');
}

function onColl(c, snap) {
  if (snap.metadata.fromCache) return;
  const rows = new Map(snap.docs.map((d) => [d.id, d.data()]));
  if (!adopted) { first[c] = rows; adoptIfReady(); return; }
  let touched = false;
  const list = store.state[c];
  for (const [id, data] of rows) {
    if (dirty.has(c + '/' + id)) continue;
    const j = sig(data);
    if (known[c].get(id) === j) continue;
    known[c].set(id, j);
    const item = { ...JSON.parse(j), id };
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = item; else list.push(item);
    touched = true;
  }
  for (const id of [...known[c].keys()]) {
    if (rows.has(id) || dirty.has(c + '/' + id)) continue;
    known[c].delete(id);
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) { list.splice(at, 1); touched = true; }
  }
  if (touched) applyRemote();
}

function onLayout(snap) {
  if (snap.metadata.fromCache) return;
  const data = snap.exists ? snap.data() : null;
  if (!adopted) { first.layout = data ? JSON.parse(sig(data)) : null; adoptIfReady(); return; }
  if (!data || dirty.has('plan/layout')) return;
  const j = sig(data);
  if (known.layout === j) return;
  known.layout = j;
  store.state.layout = JSON.parse(j);
  applyRemote();
}

function applyRemote() {
  store.state = normalize(store.state);
  store.undo.length = 0;
  saveLocal();
  emit('remote');
}

let slowTimer = 0;
export async function connect() {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  setSync('connecting');
  try { db = await window.claude.use('db'); } catch (e) { db = null; }
  if (!db) { setSync('device'); return; }
  slowTimer = setTimeout(() => { if (!adopted) setSync('offline'); }, 10000);
  const dead = () => { if (!adopted || store.sync === 'shared') setSync('offline'); };
  for (const c of COLLS) db.collection(c).onSnapshot((s) => onColl(c, s), dead);
  db.doc('plan/layout').onSnapshot(onLayout, dead);
}
