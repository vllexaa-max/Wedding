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
export const LAYOUT_VERSION = 4;

export const MEALS = [
  ['standard', 'Standard'],
  ['vegetarian', 'Vegetarian'],
  ['vegan', 'Vegan'],
  ['child', 'Child menu'],
];

export const ITEM_NAMES = { dance: 'Dance floor', arch: 'Floral arch', bar: 'Bar', lectern: 'Lectern', screen: 'Screen and projector' };

// What Schloss Eckartsau has in the house, from its 2027 wedding folder (page 5):
// 80 x 120 cm tables used singly for 6, doubled for 8 or in long rows, gold
// chairs, standing tables, wine tavern sets and a 5 x 4 m mobile dance floor.
export const CASTLE = {
  tables: 100, chairs: 300, standing: 10, tavern: 10, dance: [5, 4],
  standingCover: 35, standingPlain: 20, projector: 100,
};
export const TABLE_KINDS = {
  single: { label: 'Single table', hint: '80 × 120 cm, 6 chairs', shape: 'rect', len: 1.2, wid: 0.8 },
  double: { label: 'Double table', hint: 'two tables, 8 chairs', shape: 'rect', len: 1.6, wid: 1.2 },
  row: { label: 'Long row', hint: 'tables end to end', shape: 'rect', len: 3.6, wid: 0.8 },
  tavern: { label: 'Wine tavern set', hint: 'table and two benches, 8 seats', shape: 'tavern', len: 2.2, wid: 0.5 },
  standing: { label: 'Standing table', hint: 'for the reception', shape: 'standing' },
  round: { label: 'Round table', hint: 'hired in, not castle stock', shape: 'round' },
};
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
  const base = k === 'dance' ? [it.w / 2 + 0.15, it.d / 2 + 0.15] : k === 'arch' ? [2.5, 0.5] : k === 'bar' ? [it.len / 2 + 0.1, 0.5]
    : k === 'screen' ? [1.3, 0.5] : [0.4, 0.4];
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
  dance: { x: 10.95, z: -1.7, r: 0, on: true, w: 5, d: 4 },
  arch: { x: 0, z: -4.45, r: 0, on: true },
  bar: { x: 10.95, z: 3.9, r: 0, on: true, len: 3 },
  lectern: { x: -2.6, z: -4.3, r: 0, on: false },
  screen: { x: -5.6, z: -4.4, r: 0, on: false },
});

// Ready-made table plans for about 80 guests. The first is the preferred one:
// it uses only the castle's own tables, as its wedding folder recommends for
// large groups.
export const PRESETS = {
  rows: { label: 'Four long rows of castle tables', hint: '20 castle tables, 88 seats, 1.1 m aisles', preferred: true },
  rounds: { label: 'Eight round tables of ten', hint: '80 seats, round tables hired in' },
};
export function presetTables(kind) {
  if (kind === 'rounds') {
    return SPOTS.map(([x, z], i) => ({
      id: 't' + (i + 1), n: i + 1, name: 'Table ' + (i + 1), shape: 'round',
      seats: Array(10).fill(null), x, z, r: 0,
    }));
  }
  return [-4.8, -1.6, 1.6, 4.8].map((x, i) => ({
    id: 't' + (i + 1), n: i + 1, name: 'Table ' + (i + 1), shape: 'rect', len: 6, wid: 0.8,
    seats: Array(22).fill(null), x, z: 1.05, r: Math.PI / 2,
  }));
}
const HEAD_SPOT = [0, -3.85];

// Swap the dining tables for a preset. The sweetheart table and standing tables
// stay; guests who sat at a replaced table need a new chair.
export function applyPreset(state, kind) {
  const keep = state.tables.filter((t) => t.shape === 'head' || t.shape === 'standing');
  const moved = state.tables.filter((t) => !keep.includes(t)).reduce((n, t) => n + t.seats.filter(Boolean).length, 0);
  for (const t of keep) if (t.shape === 'head') [t.x, t.z, t.r] = [...HEAD_SPOT, 0];
  const base = Math.max(0, ...keep.map((t) => t.n));
  state.tables = [...keep, ...presetTables(kind).map((t, i) => ({ ...t, id: uid('t'), n: base + i + 1 }))];
  return moved;
}

export function defaultState() {
  const tables = presetTables('rows');
  tables.unshift({
    id: 'thead', n: 0, name: 'Sweetheart table', shape: 'head', len: 1.2, wid: 0.8,
    seats: ['g-a', 'g-b'], x: HEAD_SPOT[0], z: HEAD_SPOT[1], r: 0,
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
    const seats = (Array.isArray(t.seats) ? t.seats : []).slice(0, 60).map((id) => {
      if (!id || !known.has(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
    const shape = t.shape === 'long' ? 'rect' : ['round', 'rect', 'tavern', 'head', 'standing'].includes(t.shape) ? t.shape : 'round';
    const table = {
      id: String(t.id), n: Number(t.n) || 0, name: String(t.name || 'Table').slice(0, 40),
      shape, seats, x: num(t.x), z: num(t.z), r: num(t.r),
    };
    if (shape === 'rect' || shape === 'head') {
      // Tables saved before the castle's 80 x 120 cm tables: nearest whole number of them.
      const guess = shape === 'head' ? Math.ceil(seats.length / 2) : Math.round((seats.length - 2) / 4);
      const double = Number(t.wid) === 1.2;
      table.wid = double ? 1.2 : 0.8;
      table.len = double ? 1.6 : 1.2 * Math.max(1, Math.min(12, Math.round((Number(t.len) || guess * 1.2) / 1.2)));
    }
    if (shape === 'tavern') { table.len = 2.2; table.wid = 0.5; }
    if (shape === 'round') while (seats.length < 1) seats.push(null);
    else fitSeats(table, tableDims(table).cap);
    out.tables.push(table);
  }
  out.tables.sort((p, q) => p.n - q.n);
  const was = (s && s.layout && s.layout.v) || 0;
  const dining = out.tables.filter((t) => t.shape !== 'head' && t.shape !== 'standing');
  if (old && dining.every((t) => /^t\d+$/.test(t.id) && !t.seats.some(Boolean))) {
    // Nobody is seated at the starter tables yet: move to the preferred plan.
    out.tables = [...out.tables.filter((t) => !dining.includes(t)), ...presetTables('rows')];
    for (const t of out.tables) if (t.shape === 'head') [t.x, t.z, t.r] = [...HEAD_SPOT, 0];
    out.tables.sort((p, q) => p.n - q.n);
  } else if (old && was < 3) {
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
  if (t.shape === 'standing') return { radius: 0.4, reach: 0.75, cap: 0, mods: 1 };
  if (t.shape === 'round') {
    const radius = Math.min(1.25, Math.max(0.6, 0.5 + n * 0.04));
    return { radius, reach: radius + 0.75, cap: n, mods: 0 };
  }
  const len = t.len || 1.2, wid = t.wid || 0.8;
  // One chair per 60 cm of edge; a tavern bench takes four a side.
  const side = t.shape === 'tavern' ? 4 : Math.floor(len / 0.6 + 0.01);
  const end = t.shape === 'rect' ? Math.floor(wid / 0.6 + 0.01) : 0;
  const cap = t.shape === 'head' ? side : side * 2 + end * 2;
  const mods = t.shape === 'tavern' ? 0 : wid > 1 ? 2 : Math.round(len / 1.2);
  return { len, wid, side, end, cap, mods, reach: Math.hypot(len / 2 + (end ? 0.65 : 0.1), wid / 2 + 0.65) };
}

// Half-width and half-depth of the floor a table takes with its chairs, as it is turned.
export function tableExtent(t) {
  const d = tableDims(t);
  if (d.radius) return [d.reach, d.reach];
  const a = d.len / 2 + (d.end ? 0.65 : 0.1), b = d.wid / 2 + 0.65;
  const c = Math.abs(Math.cos(t.r)), s = Math.abs(Math.sin(t.r));
  return [a * c + b * s, a * s + b * c];
}

// Seats in the table's own frame, going round the table. rot is the chair's turn
// about the vertical axis; a chair with rot 0 sits on the +z side and faces -z.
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
  const off = d.wid / 2 + (t.shape === 'tavern' ? 0.32 : 0.4), pitch = d.len / d.side;
  for (let k = 0; k < d.side; k++) out.push({ x: (k - (d.side - 1) / 2) * pitch, z: -off, rot: Math.PI });
  if (t.shape === 'head') return out;
  for (let k = 0; k < d.end; k++) out.push({ x: d.len / 2 + 0.4, z: (k - (d.end - 1) / 2) * (d.wid / d.end), rot: Math.PI / 2 });
  for (let k = 0; k < d.side; k++) out.push({ x: -(k - (d.side - 1) / 2) * pitch, z: off, rot: 0 });
  for (let k = 0; k < d.end; k++) out.push({ x: -d.len / 2 - 0.4, z: -(k - (d.end - 1) / 2) * (d.wid / d.end), rot: -Math.PI / 2 });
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

// Gap between two floor rectangles given by centre and half-extents; negative when they overlap.
function gap(ax, az, [ahx, ahz], bx, bz, [bhx, bhz]) {
  const gx = Math.abs(ax - bx) - ahx - bhx, gz = Math.abs(az - bz) - ahz - bhz;
  return gx > 0 && gz > 0 ? Math.hypot(gx, gz) : Math.max(gx, gz);
}

// Free floor around a table, in metres: to the nearest other table (chair back
// to chair back) and to the nearest wall of its room.
export function clearance(state, t) {
  const ext = tableExtent(t), round = !!tableDims(t).radius;
  let toTable = Infinity, other = null;
  for (const o of state.tables) {
    if (o.id === t.id) continue;
    const both = round && !!tableDims(o).radius;
    const g = both ? Math.hypot(o.x - t.x, o.z - t.z) - ext[0] - tableExtent(o)[0] : gap(t.x, t.z, ext, o.x, o.z, tableExtent(o));
    if (g < toTable) { toTable = g; other = o; }
  }
  const a = areaAt(state, t.x, t.z);
  const toWall = Math.min(a.w / 2 - Math.abs(t.x - a.x) - ext[0], a.d / 2 - Math.abs(t.z - a.z) - ext[1]);
  return { toTable, other, toWall, area: a };
}

export function tableSizeText(t) {
  const d = tableDims(t);
  const m = (v) => (Math.round(v * 100) / 100) + ' m';
  if (d.radius) return `${m(d.radius * 2)} across`;
  const what = t.shape === 'tavern' ? 'Tavern set' : d.mods === 1 ? 'One castle table' : d.wid > 1 ? 'Two castle tables side by side' : `${d.mods} castle tables in a row`;
  return `${what}, ${m(d.len)} × ${m(d.wid)}`;
}

// How much of the castle's own furniture the plan uses.
export function stock(state) {
  const u = { tables: 0, chairs: 0, standing: 0, tavern: 0, round: 0 };
  for (const t of state.tables) {
    if (t.shape === 'standing') u.standing++;
    else if (t.shape === 'tavern') u.tavern++;
    else if (t.shape === 'round') { u.round++; u.chairs += t.seats.length; }
    else { u.tables += tableDims(t).mods; u.chairs += t.seats.length; }
  }
  return u;
}

// First free spot for a new table: Festsaal first, then the Roter Salon;
// standing tables go to the Säulenhalle when it is in use.
function freeSpot(state, t) {
  const ext = tableExtent(t);
  const order = t.shape === 'standing' && state.layout.hall ? [AREAS.hall, AREAS.fest, AREAS.salon] : [AREAS.fest, AREAS.salon];
  for (const a of order) {
    for (let z = a.z + a.d / 2 - ext[1] - 0.2; z >= a.z - a.d / 2 + ext[1]; z -= 0.4) {
      for (let x = a.x - a.w / 2 + ext[0] + 0.2; x <= a.x + a.w / 2 - ext[0]; x += 0.4) {
        const clear = state.tables.every((o) => gap(x, z, ext, o.x, o.z, tableExtent(o)) > 0.1) &&
          Object.keys(state.layout.items).every((k) => {
            const it = state.layout.items[k];
            return !it.on || gap(x, z, ext, it.x, it.z, itemExtent(state, k)) > 0;
          }) &&
          (a.key !== 'hall' || HALL_COLUMNS.every(([cx, cz]) => gap(x, z, ext, cx, cz, [0.4, 0.4]) > 0));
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

export function addTable(state, kind) {
  const def = TABLE_KINDS[kind] || TABLE_KINDS.round;
  const n = Math.max(0, ...state.tables.map((t) => t.n)) + 1;
  const standing = def.shape === 'standing';
  const count = state.tables.filter((t) => (t.shape === 'standing') === standing && t.shape !== 'head').length + 1;
  const t = { id: uid('t'), n, name: (standing ? 'Standing table ' : 'Table ') + count, shape: def.shape, seats: [], x: 0, z: 0, r: 0 };
  if (def.len) { t.len = def.len; t.wid = def.wid; }
  t.seats = Array(def.shape === 'round' ? 10 : tableDims(t).cap).fill(null);
  [t.x, t.z] = freeSpot(state, t);
  state.tables.push(t);
  return t;
}

// Make a row longer or shorter by whole castle tables. Returns who lost a chair.
export function setRow(t, mods) {
  if (t.shape !== 'rect' && t.shape !== 'head') return [];
  t.wid = 0.8;
  t.len = 1.2 * Math.max(1, Math.min(12, mods));
  return fitSeats(t, tableDims(t).cap);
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
  if (t.shape !== 'round') return [];
  return fitSeats(t, Math.max(1, Math.min(14, n)));
}

function fitSeats(t, n) {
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
