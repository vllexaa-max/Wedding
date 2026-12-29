// Data model, seat geometry, rules and auto-seating. No DOM, no three.js.

export const ROOM = { w: 30, d: 19, wallH: 7.5 };

export const MEALS = [
  ['standard', 'Standard'],
  ['vegetarian', 'Vegetarian'],
  ['vegan', 'Vegan'],
  ['child', 'Child menu'],
];

export const ITEM_NAMES = { dance: 'Dance floor', arch: 'Floral arch', bar: 'Bar' };
export const ITEM_RADIUS = { dance: 3.6, arch: 2.2, bar: 2.2 };

export const uid = (p) => p + Math.random().toString(36).slice(2, 10);

export function defaultState() {
  const spots = [
    [-12.2, -4.4], [-7.6, -4.4], [-12.2, 0.4], [-7.6, 0.4], [-9.9, 5.2],
    [7.6, -4.4], [12.2, -4.4], [7.6, 0.4], [12.2, 0.4], [9.9, 5.2],
  ];
  const tables = spots.map(([x, z], i) => ({
    id: 't' + (i + 1), n: i + 1, name: 'Table ' + (i + 1), shape: 'round',
    seats: Array(10).fill(null), x, z, r: 0,
  }));
  tables.unshift({
    id: 'thead', n: 0, name: 'Sweetheart table', shape: 'head',
    seats: ['g-a', 'g-b'], x: 0, z: -5.4, r: 0,
  });
  return {
    layout: {
      a: 'Kika', b: 'Vlado', venue: 'Schloss Eckartsau',
      items: {
        dance: { x: 0, z: 1.2, r: 0, on: true },
        arch: { x: 0, z: -7.2, r: 0, on: true },
        bar: { x: 0, z: 7.4, r: 0, on: true },
      },
    },
    tables,
    guests: [
      { id: 'g-a', name: 'Kika', side: 'a', group: '', meal: 'standard', note: '' },
      { id: 'g-b', name: 'Vlado', side: 'b', group: '', meal: 'standard', note: '' },
    ],
    rules: [],
  };
}

// Fill in anything a saved or shared copy is missing, so old data still loads.
export function normalize(s) {
  const d = defaultState();
  const out = { layout: { ...d.layout, ...(s && s.layout) }, tables: [], guests: [], rules: [] };
  out.layout.items = { ...d.layout.items };
  for (const k of Object.keys(d.layout.items)) {
    out.layout.items[k] = { ...d.layout.items[k], ...((s && s.layout && s.layout.items && s.layout.items[k]) || {}) };
  }
  out.layout.a = String(out.layout.a || 'Kika').slice(0, 40);
  out.layout.b = String(out.layout.b || 'Vlado').slice(0, 40);
  for (const g of (s && s.guests) || []) {
    if (!g || !g.id) continue;
    out.guests.push({
      id: String(g.id), name: String(g.name || 'Guest').slice(0, 80),
      side: ['a', 'b', 'both'].includes(g.side) ? g.side : 'both',
      group: String(g.group || '').slice(0, 60),
      meal: MEALS.some((m) => m[0] === g.meal) ? g.meal : 'standard',
      note: String(g.note || '').slice(0, 200),
    });
  }
  const known = new Set(out.guests.map((g) => g.id));
  const seen = new Set();
  for (const t of (s && s.tables) || []) {
    if (!t || !t.id) continue;
    const seats = (Array.isArray(t.seats) ? t.seats : []).slice(0, 24).map((id) => {
      if (!id || !known.has(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
    while (seats.length < 1) seats.push(null);
    out.tables.push({
      id: String(t.id), n: Number(t.n) || 0, name: String(t.name || 'Table').slice(0, 40),
      shape: ['round', 'long', 'head'].includes(t.shape) ? t.shape : 'round',
      seats, x: num(t.x), z: num(t.z), r: num(t.r),
    });
  }
  out.tables.sort((p, q) => p.n - q.n);
  for (const r of (s && s.rules) || []) {
    if (r && r.id && known.has(r.a) && known.has(r.b) && r.a !== r.b) {
      out.rules.push({ id: String(r.id), type: r.type === 'apart' ? 'apart' : 'together', a: r.a, b: r.b });
    }
  }
  return out;
}
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/* ---------- geometry ---------- */

export function tableDims(t) {
  const n = t.seats.length;
  if (t.shape === 'round') {
    const radius = Math.min(1.25, Math.max(0.6, 0.5 + n * 0.04));
    return { radius, reach: radius + 0.75 };
  }
  const perSide = t.shape === 'head' ? n : Math.ceil(n / 2);
  const len = Math.max(1.4, perSide * 0.64 + 0.3);
  return { len, wid: 1.0, perSide, reach: Math.hypot(len / 2, 1.1) };
}

// Seats in the table's own frame. rot is the chair's turn about the vertical axis;
// a chair with rot 0 sits on the +z side and faces -z.
export function seatLayout(t) {
  const n = t.seats.length;
  const d = tableDims(t);
  const out = [];
  if (t.shape === 'round') {
    const R = d.radius + 0.4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      out.push({ x: Math.sin(a) * R, z: Math.cos(a) * R, rot: a });
    }
    return out;
  }
  const off = d.wid / 2 + 0.4;
  for (let i = 0; i < n; i++) {
    const back = t.shape === 'head' || i < d.perSide;
    const k = back ? i : i - d.perSide;
    const count = back ? d.perSide : n - d.perSide;
    const x = (k - (count - 1) / 2) * 0.64;
    out.push(back ? { x, z: -off, rot: Math.PI } : { x: -x, z: off, rot: 0 });
  }
  return out;
}

export function clampToRoom(x, z, reach) {
  const mx = ROOM.w / 2 - reach - 0.2, mz = ROOM.d / 2 - reach - 0.2;
  return [Math.max(-mx, Math.min(mx, x)), Math.max(-mz, Math.min(mz, z))];
}

/* ---------- lookups ---------- */

export function seatIndex(state) {
  const m = new Map();
  for (const t of state.tables) t.seats.forEach((id, i) => { if (id) m.set(id, { table: t, idx: i }); });
  return m;
}

export function stats(state) {
  let seats = 0, seated = 0;
  for (const t of state.tables) { seats += t.seats.length; seated += t.seats.filter(Boolean).length; }
  return { seats, seated, guests: state.guests.length, tables: state.tables.length };
}

export function sideName(state, side) {
  return side === 'a' ? state.layout.a + '’s side' : side === 'b' ? state.layout.b + '’s side' : 'Both sides';
}

export function ruleStatus(state, rule, idx = seatIndex(state)) {
  const a = idx.get(rule.a), b = idx.get(rule.b);
  if (!a || !b) return rule.type === 'together' ? 'waiting' : 'ok';
  const same = a.table.id === b.table.id;
  return (rule.type === 'together') === same ? 'ok' : 'broken';
}

/* ---------- edits (call inside store.change) ---------- */

export function unseat(state, gid) {
  for (const t of state.tables) {
    const i = t.seats.indexOf(gid);
    if (i >= 0) t.seats[i] = null;
  }
}

// Put a guest on a seat. Whoever sat there trades places with them.
export function seatGuest(state, gid, tableId, idx) {
  const t = state.tables.find((x) => x.id === tableId);
  if (!t || idx < 0 || idx >= t.seats.length) return;
  const from = seatIndex(state).get(gid);
  const other = t.seats[idx];
  if (other === gid) return;
  unseat(state, gid);
  t.seats[idx] = gid;
  if (other && from) from.table.seats[from.idx] = other;
}

export function removeGuest(state, gid) {
  unseat(state, gid);
  state.guests = state.guests.filter((g) => g.id !== gid);
  state.rules = state.rules.filter((r) => r.a !== gid && r.b !== gid);
}

export function addTable(state, shape) {
  const n = Math.max(0, ...state.tables.map((t) => t.n)) + 1;
  const count = state.tables.filter((t) => t.shape !== 'head').length + 1;
  const t = {
    id: uid('t'), n, name: 'Table ' + count, shape,
    seats: Array(shape === 'round' ? 10 : 8).fill(null), x: 0, z: 0, r: 0,
  };
  // First free spot on a coarse grid, front of the room first.
  const reach = tableDims(t).reach;
  let best = null;
  for (let z = 6; z >= -6 && !best; z -= 1.5) {
    for (let x = -12; x <= 12; x += 1.5) {
      const clear = state.tables.every((o) => Math.hypot(o.x - x, o.z - z) > tableDims(o).reach + reach) &&
        Object.entries(state.layout.items).every(([k, it]) => !it.on || Math.hypot(it.x - x, it.z - z) > ITEM_RADIUS[k] + reach);
      if (clear) { best = [x, z]; break; }
    }
  }
  [t.x, t.z] = best || [0, 5];
  state.tables.push(t);
  return t;
}

export function resizeTable(t, n) {
  n = Math.max(1, Math.min(t.shape === 'round' ? 14 : 24, n));
  const kept = t.seats.filter(Boolean);
  if (n >= t.seats.length) {
    while (t.seats.length < n) t.seats.push(null);
    return [];
  }
  // Shrinking: keep people in order, drop the ones who no longer fit.
  const stay = kept.slice(0, n), dropped = kept.slice(n);
  const next = t.seats.slice(0, n);
  const missing = stay.filter((id) => !next.includes(id));
  for (let i = 0; i < next.length; i++) {
    if (next[i] && !stay.includes(next[i])) next[i] = null;
  }
  for (const id of missing) next[next.indexOf(null)] = id;
  t.seats = next;
  return dropped;
}

/* ---------- auto-seating ---------- */

// Seats everyone without a chair. Families (same group) and "sit together"
// pairs go to one table where they fit; "keep apart" pairs never share one.
export function autoSeat(state) {
  const idx = seatIndex(state);
  const byId = new Map(state.guests.map((g) => [g.id, g]));
  const root = new Map(state.guests.map((g) => [g.id, g.id]));
  const find = (x) => { while (root.get(x) !== x) { root.set(x, root.get(root.get(x))); x = root.get(x); } return x; };
  const join = (a, b) => { if (byId.has(a) && byId.has(b)) root.set(find(a), find(b)); };
  const groups = new Map();
  for (const g of state.guests) {
    const k = g.group.trim().toLowerCase();
    if (!k) continue;
    if (groups.has(k)) join(g.id, groups.get(k)); else groups.set(k, g.id);
  }
  const apart = new Map();
  for (const r of state.rules) {
    if (r.type === 'together') join(r.a, r.b);
    else {
      if (!apart.has(r.a)) apart.set(r.a, new Set());
      if (!apart.has(r.b)) apart.set(r.b, new Set());
      apart.get(r.a).add(r.b); apart.get(r.b).add(r.a);
    }
  }
  const clusters = new Map();
  for (const g of state.guests) {
    if (idx.has(g.id)) continue;
    const k = find(g.id);
    if (!clusters.has(k)) clusters.set(k, []);
    clusters.get(k).push(g.id);
  }
  const queue = [...clusters.values()].sort((p, q) => q.length - p.length);
  const tables = state.tables.filter((t) => t.shape !== 'head');
  const clashes = (gid, t) => { const s = apart.get(gid); return !!s && t.seats.some((o) => o && s.has(o)); };
  let seated = 0;
  const left = [];

  while (queue.length) {
    const cluster = queue.shift();
    const k = find(cluster[0]);
    const side = majority(cluster.map((id) => byId.get(id).side));
    let best = null, bestScore = -Infinity;
    for (const t of tables) {
      const free = t.seats.filter((s) => !s).length;
      const ok = cluster.filter((id) => !clashes(id, t)).length;
      if (!free || !ok) continue;
      const here = t.seats.filter(Boolean);
      const mates = here.filter((o) => find(o) === k).length;
      const sameSide = here.filter((o) => byId.get(o) && byId.get(o).side === side).length;
      const score = mates * 100 + (free >= ok ? 50 - (free - ok) * 0.5 : -(ok - free) * 6) + sameSide * 2 +
        (ok < cluster.length ? -20 : 0);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (!best) { left.push(...cluster); continue; }
    const rest = [];
    for (const id of cluster) {
      const at = nextFree(best, k, find);
      if (at < 0 || clashes(id, best)) { rest.push(id); continue; }
      best.seats[at] = id;
      seated++;
    }
    if (rest.length) {
      if (rest.length === cluster.length) left.push(...rest); else queue.unshift(rest);
    }
  }
  return { seated, left };
}

function majority(list) {
  const c = {};
  let top = list[0];
  for (const v of list) { c[v] = (c[v] || 0) + 1; if (c[v] > c[top]) top = v; }
  return top;
}

// The free seat closest to someone from the same party, else the first free one.
function nextFree(t, k, find) {
  const n = t.seats.length;
  const mate = t.seats.findIndex((o) => o && find(o) === k);
  if (mate < 0) return t.seats.indexOf(null);
  for (let d = 1; d < n; d++) {
    for (const i of [(mate + d) % n, (mate - d + n) % n]) if (!t.seats[i]) return i;
  }
  return -1;
}

/* ---------- text export ---------- */

export function seatingText(state) {
  const byId = new Map(state.guests.map((g) => [g.id, g]));
  const idx = seatIndex(state);
  const lines = [`${state.layout.a} & ${state.layout.b}: seating at ${state.layout.venue}`, ''];
  for (const t of state.tables) {
    const here = t.seats.filter(Boolean);
    lines.push(`${t.name} (${here.length}/${t.seats.length})`);
    t.seats.forEach((id, i) => {
      const g = id && byId.get(id);
      if (!g) return;
      const extra = [g.meal !== 'standard' ? MEALS.find((m) => m[0] === g.meal)[1] : '', g.note].filter(Boolean).join(', ');
      lines.push(`  ${i + 1}. ${g.name}${extra ? ' (' + extra + ')' : ''}`);
    });
    lines.push('');
  }
  const loose = state.guests.filter((g) => !idx.has(g.id));
  if (loose.length) lines.push(`Not seated yet (${loose.length}): ${loose.map((g) => g.name).join(', ')}`);
  return lines.join('\n').trim();
}
