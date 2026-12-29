// Data model, seat geometry, rules and auto-seating. No DOM, no three.js.

// Sizes in metres. Festsaal and Roter Salon are the venue's published figures;
// the Säulenhalle is given as "about 24 x 10 m". x runs left to right, z from the
// back wall toward the viewer. The Roter Salon is to the right of the Festsaal,
// the Säulenhalle is drawn apart, in front, because it is a separate space.
export const WALL = { h: 7.5, gap: 0.3 };
export const AREAS = {
  fest: { key: 'fest', name: 'Festsaal', x: 0, z: 0, w: 14.5, d: 10 },
  salon: { key: 'salon', name: 'Roter Salon', x: 10.95, z: 0, w: 6.8, d: 10 },
  hall: { key: 'hall', name: 'Säulenhalle', x: 3.55, z: 13.5, w: 24, d: 10 },
};
export const HALL_COLUMNS = [-8, -4, 0, 4, 8].flatMap((dx) => [[AREAS.hall.x + dx, AREAS.hall.z - 2], [AREAS.hall.x + dx, AREAS.hall.z + 2]]);
export const activeAreas = (state) => [AREAS.fest, AREAS.salon, ...(state.layout.hall ? [AREAS.hall] : [])];
export const LAYOUT_VERSION = 3;

export const MEALS = [
  ['standard', 'Standard'],
  ['vegetarian', 'Vegetarian'],
  ['vegan', 'Vegan'],
  ['child', 'Child menu'],
];

export const ITEM_NAMES = { dance: 'Dance floor', arch: 'Floral arch', bar: 'Bar' };
// Half-width and half-depth of each piece of decor, for keeping it inside a room.
// Sizes hire companies commonly offer. Dance floors come in 1 m panels; allow
// roughly half a square metre per person dancing. A bar needs about 1.5 to 2 m
// of counter per bartender, and one bartender serves 50 to 75 guests.
export const DANCE_SIZES = [[3, 3], [4, 4], [5, 4], [5, 5], [6, 4], [6, 5], [6, 6]];
export const BAR_SIZES = [[1.5, 'one bartender, up to about 50 guests'], [2, 'one bartender, up to about 75 guests'],
  [3, 'two bartenders, up to about 120 guests'], [4, 'two or three bartenders, 150 guests and more']];
export const dancers = (w, d) => Math.round((w * d) / 0.5 / 5) * 5;

export function itemExtent(state, k) {
  const it = state.layout.items[k];
  const base = k === 'dance' ? [it.w / 2 + 0.15, it.d / 2 + 0.15] : k === 'arch' ? [2.5, 0.5] : [it.len / 2 + 0.1, 0.5];
  return Math.abs(Math.sin(it.r)) > 0.7 ? [base[1], base[0]] : base;
}

export const uid = (p) => p + Math.random().toString(36).slice(2, 10);

// Eight round tables of ten for about 80 guests: the roomiest arrangement in the
// Festsaal, with at least 50 cm between chair backs and 40 cm to the walls.
const SPOTS = [
  [-5.2, -2.9], [5.2, -2.9],
  [-1.9, -1.0], [1.9, -1.0],
  [-5.2, 1.0], [5.2, 1.0],
  [-1.9, 2.95], [1.9, 2.95],
];
const defaultItems = () => ({
  dance: { x: 10.95, z: -1.7, r: 0, on: true, w: 5, d: 5 },
  arch: { x: 0, z: -4.45, r: 0, on: true },
  bar: { x: 10.95, z: 3.9, r: 0, on: true, len: 3 },
});

export function defaultState() {
  const tables = SPOTS.map(([x, z], i) => ({
    id: 't' + (i + 1), n: i + 1, name: 'Table ' + (i + 1), shape: 'round',
    seats: Array(10).fill(null), x, z, r: 0,
  }));
  tables.unshift({
    id: 'thead', n: 0, name: 'Sweetheart table', shape: 'head',
    seats: ['g-a', 'g-b'], x: 0, z: -3.7, r: 0,
  });
  return {
    layout: { a: 'Kika', b: 'Vlado', venue: 'Schloss Eckartsau', v: LAYOUT_VERSION, hall: false, items: defaultItems() },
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
  const old = !(s && s.layout && s.layout.v === LAYOUT_VERSION); // saved before the room got its real size
  if (old && !(s && s.layout && s.layout.v >= 2)) out.layout.items = defaultItems();
  out.layout.v = LAYOUT_VERSION;
  out.layout.hall = !!out.layout.hall;
  const dance = out.layout.items.dance, size = Number(dance.size) || 0;
  dance.w = Math.max(2, Math.min(8, size || Number(dance.w) || 5));
  dance.d = Math.max(2, Math.min(8, size || Number(dance.d) || 5));
  delete dance.size;
  out.layout.items.bar.len = Math.max(1, Math.min(5, Number(out.layout.items.bar.len) || 3));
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
    const shape = ['round', 'long', 'head', 'standing'].includes(t.shape) ? t.shape : 'round';
    if (shape === 'standing') seats.length = 0;
    else while (seats.length < 1) seats.push(null);
    out.tables.push({
      id: String(t.id), n: Number(t.n) || 0, name: String(t.name || 'Table').slice(0, 40),
      shape, seats, x: num(t.x), z: num(t.z), r: num(t.r),
    });
  }
  out.tables.sort((p, q) => p.n - q.n);
  if (old) {
    // Put the tables back into the smaller, true-to-size room; who sits where is kept.
    const tables = out.tables;
    out.tables = [];
    let spot = 0;
    for (const t of tables) {
      if (t.shape === 'head') [t.x, t.z, t.r] = [0, -3.7, 0];
      else if (t.shape === 'round' && spot < SPOTS.length) [t.x, t.z] = SPOTS[spot++];
      else if (t.shape === 'round' && /^t\d+$/.test(t.id) && !t.seats.some(Boolean)) continue; // an untouched spare table
      else if (t.shape === 'standing') { /* stays where it stands */ }
      else [t.x, t.z] = freeSpot(out, t);
      out.tables.push(t);
    }
  }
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
  if (t.shape === 'standing') return { radius: 0.4, reach: 0.75 };
  if (t.shape === 'round') {
    const radius = Math.min(1.25, Math.max(0.6, 0.5 + n * 0.04));
    return { radius, reach: radius + 0.75 };
  }
  const perSide = t.shape === 'head' ? n : Math.ceil(n / 2);
  const len = Math.max(1.4, perSide * 0.64 + 0.3);
  return { len, wid: 1.0, perSide, reach: t.shape === 'head' ? Math.max(len / 2 + 0.1, 1.0) : Math.hypot(len / 2, 1.1) };
}

// Seats in the table's own frame. rot is the chair's turn about the vertical axis;
// a chair with rot 0 sits on the +z side and faces -z.
export function seatLayout(t) {
  const n = t.seats.length;
  const d = tableDims(t);
  const out = [];
  if (t.shape === 'standing') return out;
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

// Which room a point belongs to: the one it is in, else the nearest.
export function areaAt(state, x, z) {
  let best = null, bestD = Infinity;
  for (const a of activeAreas(state)) {
    const dx = Math.max(0, Math.abs(x - a.x) - a.w / 2), dz = Math.max(0, Math.abs(z - a.z) - a.d / 2);
    const d = Math.hypot(dx, dz);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

// Keep something with half-extents hx, hz inside the room it is over.
export function clampToRoom(state, x, z, hx, hz = hx) {
  const a = areaAt(state, x, z);
  const mx = Math.max(0, a.w / 2 - hx - 0.1), mz = Math.max(0, a.d / 2 - hz - 0.1);
  return [a.x + Math.max(-mx, Math.min(mx, x - a.x)), a.z + Math.max(-mz, Math.min(mz, z - a.z))];
}

// Free floor around a table, in metres: to the nearest other table (chair back
// to chair back) and to the nearest wall of its room.
export function clearance(state, t) {
  const reach = tableDims(t).reach;
  let toTable = Infinity, other = null;
  for (const o of state.tables) {
    if (o.id === t.id) continue;
    const gap = Math.hypot(o.x - t.x, o.z - t.z) - reach - tableDims(o).reach;
    if (gap < toTable) { toTable = gap; other = o; }
  }
  const a = areaAt(state, t.x, t.z);
  const toWall = Math.min(a.w / 2 - Math.abs(t.x - a.x), a.d / 2 - Math.abs(t.z - a.z)) - reach;
  return { toTable, other, toWall, area: a };
}

export function tableSizeText(t) {
  const d = tableDims(t);
  const m = (v) => v.toFixed(2).replace(/0$/, '') + ' m';
  return d.radius ? `${m(d.radius * 2)} across` : `${m(d.len)} × ${m(d.wid)}`;
}

// First free spot for a new table: Festsaal first, then the Roter Salon;
// standing tables go to the Säulenhalle when it is in use.
function freeSpot(state, t) {
  const reach = tableDims(t).reach;
  const order = t.shape === 'standing' && state.layout.hall ? [AREAS.hall, AREAS.fest, AREAS.salon] : [AREAS.fest, AREAS.salon];
  for (const a of order) {
    for (let z = a.z + a.d / 2 - reach - 0.2; z >= a.z - a.d / 2 + reach; z -= 0.6) {
      for (let x = a.x - a.w / 2 + reach + 0.2; x <= a.x + a.w / 2 - reach; x += 0.6) {
        const clear = state.tables.every((o) => Math.hypot(o.x - x, o.z - z) > tableDims(o).reach + reach) &&
          Object.keys(state.layout.items).every((k) => {
            const it = state.layout.items[k];
            const [hx, hz] = itemExtent(state, k);
            return !it.on || Math.abs(it.x - x) > hx + reach || Math.abs(it.z - z) > hz + reach;
          }) &&
          (a.key !== 'hall' || HALL_COLUMNS.every(([cx, cz]) => Math.hypot(cx - x, cz - z) > reach + 0.4));
        if (clear) return [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
      }
    }
  }
  return [0, 2];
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
  return { seats, seated, guests: state.guests.length, tables: state.tables.filter((t) => t.seats.length).length };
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
  const standing = shape === 'standing';
  const count = state.tables.filter((t) => (t.shape === 'standing') === standing && t.shape !== 'head').length + 1;
  const t = {
    id: uid('t'), n, name: (standing ? 'Standing table ' : 'Table ') + count, shape,
    seats: standing ? [] : Array(shape === 'round' ? 10 : 8).fill(null), x: 0, z: 0, r: 0,
  };
  [t.x, t.z] = freeSpot(state, t);
  state.tables.push(t);
  return t;
}

// Use or drop the Säulenhalle. Turning it on sets out standing tables for the
// reception; turning it off clears what stood there.
export function setHall(state, on) {
  state.layout.hall = on;
  const inHall = (o) => Math.abs(o.x - AREAS.hall.x) <= AREAS.hall.w / 2 && Math.abs(o.z - AREAS.hall.z) <= AREAS.hall.d / 2;
  if (on) {
    if (!state.tables.some((t) => t.shape === 'standing')) {
      [-10, -6, -2, 2, 6, 10].forEach((dx, i) => {
        const t = addTable(state, 'standing');
        [t.x, t.z] = [AREAS.hall.x + dx, AREAS.hall.z + (i % 2 ? 0.7 : -0.7)];
      });
    }
    return;
  }
  state.tables = state.tables.filter((t) => !(t.shape === 'standing' && inHall(t)));
  for (const t of state.tables) if (inHall(t)) [t.x, t.z] = freeSpot(state, t);
  for (const k of Object.keys(state.layout.items)) {
    const it = state.layout.items[k];
    if (inHall(it)) [it.x, it.z] = clampToRoom(state, it.x, it.z, ...itemExtent(state, k));
  }
}

export function resizeTable(t, n) {
  if (t.shape === 'standing') return [];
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
    if (!t.seats.length) continue;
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
