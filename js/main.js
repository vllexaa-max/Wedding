// The editor around the 3D room: guest list, table view, rules, seating list.
import {
  MEALS, ITEM_NAMES, AREAS, activeAreas, itemExtent, uid, defaultState, tableDims, seatLayout, clampToRoom, clearance,
  tableSizeText, tableExtent, stock, setRow, PRESETS, applyPreset, CASTLE, TABLE_KINDS, DANCE_SIZES, BAR_SIZES, dancers, seatIndex, stats, sideName, ruleStatus, unseat, seatGuest, removeGuest, addTable, setHall, resizeTable,
  autoSeat, seatingText,
} from './model.js';
import { store, connect } from './store.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const ui = { mode: 'view', tab: 'guests', tableId: null, itemId: null, armed: null, filter: 'all', search: '', sheet: 'half' };
const wide = matchMedia('(min-width: 880px)');

// h('button', { class: 'btn', onclick }, 'Label'): text always goes in as text.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
const mealName = (m) => MEALS.find((x) => x[0] === m)[1];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- 3D room ---------- */
const scene = createScene($('scene'), $('labels'), {
  canDrag: () => ui.mode === 'edit' && !ui.armed && (ui.tab === 'layout' || !!ui.tableId),
  positionOf: (d) => (d.kind === 'item' ? store.state.layout.items[d.id] : store.state.tables.find((t) => t.id === d.id)),
  onDragStart: (d) => {
    store.begin();
    if (d.kind === 'item') { ui.itemId = d.id; ui.tableId = null; } else { ui.tableId = d.id; ui.itemId = null; }
  },
  onDrag: (d, x, z) => {
    const s = store.state;
    if (d.kind === 'item') {
      const it = s.layout.items[d.id];
      [it.x, it.z] = clampToRoom(s, x, z, ...itemExtent(s, d.id));
    } else {
      const t = s.tables.find((q) => q.id === d.id);
      if (t) [t.x, t.z] = clampToRoom(s, x, z, ...tableExtent(t));
    }
    scene.sync(s, ui);
  },
  onDragEnd: () => store.commit(),
  onTap: (p) => {
    if (ui.mode !== 'edit') return;
    if (ui.armed) {
      if (p.kind === 'seat') placeArmed(p.tableId, p.idx);
      else if (p.kind === 'table') {
        const t = store.state.tables.find((q) => q.id === p.id);
        const free = t ? t.seats.indexOf(null) : -1;
        if (free < 0) toast(`${t ? t.name : 'That table'} is full. Tap a chair to swap places.`); else placeArmed(p.id, free);
      }
      return;
    }
    if (p.kind === 'seat' || p.kind === 'table') openTable(p.kind === 'seat' ? p.tableId : p.id, false);
    else if (p.kind === 'item') { ui.itemId = p.id; ui.tableId = null; ui.tab = 'layout'; refresh(); }
    else if (ui.tableId || ui.itemId) { ui.tableId = ui.itemId = null; refresh(); }
  },
});

function placeArmed(tableId, idx) {
  const g = store.state.guests.find((x) => x.id === ui.armed);
  const t = store.state.tables.find((x) => x.id === tableId);
  ui.armed = null;
  if (!g || !t) return refresh();
  if (wide.matches === false) ui.sheet = 'half';
  store.change((s) => seatGuest(s, g.id, tableId, idx));
  toast(`${g.name} sits at ${t.name}.`, true);
}

function openTable(id, fly = true) {
  const t = store.state.tables.find((x) => x.id === id);
  if (!t) return;
  ui.tableId = id; ui.itemId = null;
  if (ui.sheet === 'peek') ui.sheet = 'half';
  if (fly) scene.focus(t.x, t.z);
  refresh();
}

function arm(gid) {
  ui.armed = gid; ui.tableId = null;
  if (!wide.matches) ui.sheet = 'peek';
  refresh();
}

/* ---------- frame: top bar, sheet, modes ---------- */
function refresh() {
  const s = store.state;
  const st = stats(s);
  document.title = `${s.layout.a} & ${s.layout.b} seating`;
  $('title').textContent = `${s.layout.a} & ${s.layout.b}`;
  $('subtitle').textContent = ui.mode === 'view'
    ? `${s.layout.venue}, ${activeAreas(s).map((a) => a.name).join(' + ')}`
    : `${st.seated} of ${plural(st.guests, 'guest')} seated · ${st.seats} chairs`;
  $('btn-undo').disabled = !store.undo.length;
  $('btn-view').textContent = scene.isTop() ? 'Room view' : 'From above';
  app.className = 'mode-' + ui.mode;
  $('panel').hidden = ui.mode !== 'edit';
  const phone = !wide.matches && ui.mode === 'edit';
  const heights = { peek: '70px', half: '54%', full: '90%' };
  app.style.setProperty('--sheet', phone ? (ui.sheet === 'peek' ? '70px' : '52%') : '0px');
  app.style.setProperty('--panel-h', heights[ui.sheet]);
  const armed = ui.armed && s.guests.find((g) => g.id === ui.armed);
  if (ui.armed && !armed) ui.armed = null;
  $('arming').hidden = !armed;
  if (armed) $('arming-text').textContent = `Tap a chair for ${armed.name}`;
  for (const b of $('tabs').querySelectorAll('[data-tab]')) b.setAttribute('aria-current', String(!ui.tableId && b.dataset.tab === ui.tab));
  if (ui.tableId && !s.tables.some((t) => t.id === ui.tableId)) ui.tableId = null;
  renderPanel();
  scene.sync(s, ui);
}

function renderPanel() {
  const body = $('panel-body');
  if (ui.mode !== 'edit') { body.textContent = ''; return; }
  const active = document.activeElement;
  const keep = active && body.contains(active) && active.id ? { id: active.id, a: active.selectionStart, b: active.selectionEnd } : null;
  const scroll = body.scrollTop;
  const view = ui.tableId ? tableView() : { guests: guestsView, layout: layoutView, rules: rulesView, list: listView }[ui.tab]();
  body.replaceChildren(...view.flat().filter(Boolean));
  body.scrollTop = scroll;
  if (keep && $(keep.id)) {
    const el = $(keep.id);
    el.focus();
    try { el.setSelectionRange(keep.a, keep.b); } catch (e) { /* not a text field */ }
  }
}

/* ---------- Guests ---------- */
function guestsView() {
  const s = store.state;
  const idx = seatIndex(s);
  const loose = s.guests.filter((g) => !idx.has(g.id)).length;
  const chip = (key, label) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(ui.filter === key), onclick: () => { ui.filter = key; renderPanel(); } }, label);
  const q = ui.search.trim().toLowerCase();
  const shown = s.guests
    .filter((g) => (ui.filter === 'all' || (ui.filter === 'loose' ? !idx.has(g.id) : g.side === ui.filter)))
    .filter((g) => !q || (g.name + ' ' + g.group).toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [
    h('div', { class: 'row' },
      h('input', { class: 'input grow', id: 'guest-search', type: 'search', placeholder: 'Find a guest', 'aria-label': 'Find a guest', value: ui.search, oninput: (e) => { ui.search = e.target.value; renderPanel(); } }),
      h('button', { class: 'btn primary', type: 'button', onclick: () => guestDialog(null) }, 'Add guest')),
    h('div', { class: 'chips' },
      chip('all', `Everyone ${s.guests.length}`), chip('loose', `Not seated ${loose}`),
      chip('a', sideName(s, 'a')), chip('b', sideName(s, 'b'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', type: 'button', onclick: pasteDialog }, 'Paste a list of names'),
      h('button', { class: 'btn small', type: 'button', disabled: !loose, onclick: runAutoSeat }, loose ? `Seat the ${loose} without a chair` : 'Everyone has a chair')),
    shown.length
      ? h('ul', { class: 'list' }, shown.map((g) => guestRow(g, idx.get(g.id))))
      : h('p', { class: 'empty-state' }, s.guests.length <= 2 && !q
        ? 'Only the two of you so far. Add guests one by one, or paste your whole list at once.'
        : 'No guest matches.'),
  ];
}

function guestRow(g, seat) {
  const meta = [g.group, g.meal !== 'standard' ? mealName(g.meal) : '', g.note].filter(Boolean).join(' · ');
  return h('li', { class: 'item' },
    h('button', { class: 'main', type: 'button', onclick: () => guestDialog(g.id) },
      h('span', { class: 'dot ' + g.side }, initials(g.name)),
      h('span', { class: 'text' }, h('span', { class: 'name' }, g.name), meta ? h('span', { class: 'meta' }, meta) : null)),
    seat
      ? h('button', { class: 'tag', type: 'button', title: 'Show this table', onclick: () => openTable(seat.table.id) }, seat.table.name)
      : h('button', { class: 'btn small primary', type: 'button', onclick: () => arm(g.id) }, 'Seat'));
}

function guestDialog(gid) {
  const s = store.state;
  const g = gid ? s.guests.find((x) => x.id === gid) : null;
  if (gid && !g) return;
  const seat = g && seatIndex(s).get(g.id);
  const name = h('input', { id: 'f-name', value: g ? g.name : '', maxlength: 80, autocomplete: 'off' });
  const side = h('select', { id: 'f-side' }, ['a', 'b', 'both'].map((k) => h('option', { value: k, selected: (g ? g.side : 'both') === k }, sideName(s, k))));
  const group = h('input', { id: 'f-group', value: g ? g.group : '', maxlength: 60, placeholder: 'e.g. Family Novák', list: 'f-groups', autocomplete: 'off' });
  const groups = h('datalist', { id: 'f-groups' }, [...new Set(s.guests.map((x) => x.group).filter(Boolean))].map((v) => h('option', { value: v })));
  const meal = h('select', { id: 'f-meal' }, MEALS.map(([k, label]) => h('option', { value: k, selected: (g ? g.meal : 'standard') === k }, label)));
  const note = h('input', { id: 'f-note', value: g ? g.note : '', maxlength: 200, placeholder: 'Allergy, wheelchair, high chair' });
  const table = h('select', { id: 'f-table' },
    h('option', { value: '' }, 'No chair yet'),
    s.tables.filter((t) => t.seats.includes(null) || (seat && seat.table.id === t.id)).map((t) =>
      h('option', { value: t.id, selected: !!seat && seat.table.id === t.id }, `${t.name} (${t.seats.filter((x) => !x).length} free)`)));
  const save = (e) => {
    e.preventDefault();
    const clean = name.value.trim();
    if (!clean) { name.focus(); return; }
    store.change((st) => {
      let guest = g && st.guests.find((x) => x.id === g.id);
      if (!guest) { guest = { id: uid('g') }; st.guests.push(guest); }
      Object.assign(guest, { name: clean, side: side.value, group: group.value.trim(), meal: meal.value, note: note.value.trim() });
      if (guest.id === 'g-a') st.layout.a = clean;
      if (guest.id === 'g-b') st.layout.b = clean;
      const now = seatIndex(st).get(guest.id);
      if ((now ? now.table.id : '') !== table.value) {
        unseat(st, guest.id);
        const t = st.tables.find((x) => x.id === table.value);
        if (t) t.seats[t.seats.indexOf(null)] = guest.id;
      }
    });
    closeModal();
  };
  openModal(h('form', { class: 'dialog', onsubmit: save },
    h('h2', {}, g ? g.name : 'New guest'),
    h('label', { class: 'field' }, 'Name', name),
    h('div', { class: 'row' },
      h('label', { class: 'field grow' }, 'Whose guest', side),
      h('label', { class: 'field grow' }, 'Menu', meal)),
    h('label', { class: 'field' }, 'Family or group (they are seated together)', group, groups),
    h('label', { class: 'field' }, 'Note', note),
    h('label', { class: 'field' }, 'Table', table),
    h('div', { class: 'row spread' },
      g ? h('button', { class: 'btn quiet danger', type: 'button', onclick: () => { store.change((st) => removeGuest(st, g.id)); closeModal(); toast(`${g.name} was removed.`, true); } }, 'Remove guest') : h('span'),
      h('div', { class: 'row' },
        g ? h('button', { class: 'btn', type: 'button', onclick: () => { closeModal(); arm(g.id); } }, 'Pick a chair') : null,
        h('button', { class: 'btn primary', type: 'submit' }, 'Save')))));
  if (!g) name.focus();
}

function pasteDialog() {
  const s = store.state;
  const area = h('textarea', { id: 'f-paste', rows: 8, placeholder: 'Anna Nováková, Family Novák\nPeter Novák, Family Novák\nJana Kováčová' });
  const side = h('select', { id: 'f-paste-side' }, ['both', 'a', 'b'].map((k) => h('option', { value: k }, sideName(s, k))));
  const add = (e) => {
    e.preventDefault();
    const rows = area.value.split(/\n/).map((l) => l.trim()).filter(Boolean).slice(0, 400);
    if (!rows.length) { area.focus(); return; }
    store.change((st) => {
      for (const row of rows) {
        const [name, group] = row.split(/[,;\t]/).map((p) => p.trim());
        if (name) st.guests.push({ id: uid('g'), name: name.slice(0, 80), side: side.value, group: (group || '').slice(0, 60), meal: 'standard', note: '' });
      }
    });
    closeModal();
    toast(`${plural(rows.length, 'guest')} added.`, true);
  };
  openModal(h('form', { class: 'dialog', onsubmit: add },
    h('h2', {}, 'Paste your guest list'),
    h('p', { class: 'note' }, 'One guest per line. Add a comma and a family or group name to keep people together.'),
    h('label', { class: 'field' }, 'Names', area),
    h('label', { class: 'field' }, 'Whose guests', side),
    h('div', { class: 'row spread' },
      h('button', { class: 'btn quiet', type: 'button', onclick: closeModal }, 'Cancel'),
      h('button', { class: 'btn primary', type: 'submit' }, 'Add them'))));
  area.focus();
}

function runAutoSeat() {
  let out;
  store.change((s) => { out = autoSeat(s); });
  if (!out.seated && out.left.length) toast('No free chairs that fit. Add a table in Room.');
  else toast(out.left.length
    ? `${plural(out.seated, 'guest')} seated. ${out.left.length} still need a chair: add a table in Room.`
    : `${plural(out.seated, 'guest')} seated, families together.`, true);
}

/* ---------- one table ---------- */
function tableView() {
  const s = store.state;
  const t = s.tables.find((x) => x.id === ui.tableId);
  const byId = new Map(s.guests.map((g) => [g.id, g]));
  const edit = (fn) => store.change((st) => fn(st.tables.find((x) => x.id === t.id), st));
  const filled = t.seats.filter(Boolean).length;
  const standing = t.shape === 'standing';
  const c = clearance(s, t);
  const cm = (v) => (v < 1 ? Math.round(v * 100) + ' cm' : v.toFixed(1) + ' m');
  const tight = c.toTable < 0.4 || c.toWall < 0.3;
  const room = h('p', { class: tight ? 'alert' : 'note' },
    `${tableSizeText(t)}, in the ${c.area.name}. ` +
    (!c.other ? 'No other table nearby' : c.toTable <= 0 ? `It runs into ${c.other.name}` : `${cm(c.toTable)} of free floor to ${c.other.name}`) +
    (c.toWall <= 0 ? ', and it is right against the wall' : `, ${cm(c.toWall)} to the nearest wall`) + (standing ? '.' : ', measured from the chair backs.') +
    (tight ? ' That is tight: people need about 40 cm to pass behind a chair.' : ''));
  const turn = (d) => edit((x, st) => { x.r = Math.round((x.r + d) / (Math.PI / 12)) * (Math.PI / 12); [x.x, x.z] = clampToRoom(st, x.x, x.z, ...tableExtent(x)); });
  const dims = tableDims(t);
  const row = (t.shape === 'rect' && dims.wid < 1) || t.shape === 'head';
  const step = (d) => changeSeats(t, d, row);
  return [
    h('div', { class: 'row spread' },
      h('button', { class: 'btn small quiet', type: 'button', onclick: () => { ui.tableId = null; ui.tab = 'layout'; refresh(); } }, '‹ All tables'),
      h('span', { class: 'note' }, standing ? 'For standing guests' : `${filled} of ${t.seats.length} taken`)),
    h('label', { class: 'field' }, 'Table name',
      h('input', { id: 'table-name', value: t.name, maxlength: 40, onchange: (e) => { const v = e.target.value.trim(); if (v) edit((x) => { x.name = v; }); } })),
    room,
    standing ? null : h('div', { class: 'row' },
      row || t.shape === 'round' ? h('div', { class: 'stepper', role: 'group', 'aria-label': row ? 'Tables in the row' : 'Chairs' },
        h('button', { type: 'button', 'aria-label': row ? 'One table shorter' : 'One chair fewer', onclick: () => step(-1) }, '−'),
        h('output', {}, row ? `${dims.mods} × table` : `${t.seats.length} chairs`),
        h('button', { type: 'button', 'aria-label': row ? 'One table longer' : 'One more chair', onclick: () => step(1) }, '+')) : null,
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Turn left', title: 'Turn left', onclick: () => turn(Math.PI / 12) }, '↺'),
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Turn right', title: 'Turn right', onclick: () => turn(-Math.PI / 12) }, '↻')),
    standing ? null : diagram(t, byId),
    standing ? null : h('ul', { class: 'list' }, t.seats.map((gid, i) => {
      const g = gid && byId.get(gid);
      return h('li', { class: 'item' },
        h('button', { class: 'main', type: 'button', onclick: () => (g ? guestDialog(g.id) : seatPicker(t.id, i)) },
          h('span', { class: 'dot ' + (g ? g.side : 'empty') }, g ? initials(g.name) : String(i + 1)),
          h('span', { class: 'text' },
            h('span', { class: 'name' }, g ? g.name : 'Free chair'),
            h('span', { class: 'meta' }, g ? [`Chair ${i + 1}`, g.meal !== 'standard' ? mealName(g.meal) : '', g.note].filter(Boolean).join(' · ') : 'Tap to seat someone'))),
        g ? h('button', { class: 'btn small quiet', type: 'button', 'aria-label': `Take ${g.name} off this table`, onclick: () => edit((x) => { x.seats[i] = null; }) }, 'Unseat') : null);
    })),
    h('p', { class: 'note' }, 'Drag the table in the room to move it.'),
    h('button', { class: 'btn quiet danger', type: 'button', onclick: () => {
      store.change((st) => { st.tables = st.tables.filter((x) => x.id !== t.id); });
      ui.tableId = null; ui.tab = 'layout'; refresh();
      toast(`${t.name} was removed${filled ? `, ${plural(filled, 'guest')} need a new chair` : ''}.`, true);
    } }, 'Remove this table'),
  ];
}

function changeSeats(t, d, row) {
  let dropped = [];
  store.change((st) => {
    const x = st.tables.find((q) => q.id === t.id);
    dropped = row ? setRow(x, tableDims(x).mods + d) : resizeTable(x, x.seats.length + d);
    [x.x, x.z] = clampToRoom(st, x.x, x.z, ...tableExtent(x));
  });
  if (dropped.length) toast(`${plural(dropped.length, 'guest')} lost their chair.`, true);
}

function diagram(t, byId) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };
  const d = tableDims(t), lay = seatLayout(t);
  const ex = Math.max(...lay.map((p) => Math.abs(p.x))) + 0.45, ez = Math.max(...lay.map((p) => Math.abs(p.z)), 0.6) + 0.45;
  const svg = el('svg', { class: 'diagram', viewBox: `${-ex} ${-ez} ${ex * 2} ${ez * 2}`, role: 'group', 'aria-label': `${t.name} seen from above` });
  svg.append(t.shape === 'round'
    ? el('circle', { class: 'cloth', r: d.radius })
    : el('rect', { class: 'cloth', x: -d.len / 2, y: -d.wid / 2, width: d.len, height: d.wid, rx: 0.06 }));
  lay.forEach((p, i) => {
    const g = t.seats[i] && byId.get(t.seats[i]);
    const seat = el('g', { class: 'seat' + (g ? ' taken ' + g.side : ''), tabindex: 0, role: 'button', transform: `translate(${p.x} ${p.z})`, 'aria-label': g ? `Chair ${i + 1}: ${g.name}` : `Chair ${i + 1}: free` },
      el('circle', { r: 0.27 }), el('text', {}, g ? initials(g.name) : String(i + 1)));
    const go = () => (g ? guestDialog(g.id) : seatPicker(t.id, i));
    seat.addEventListener('click', go);
    seat.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    svg.append(seat);
  });
  return svg;
}

function seatPicker(tableId, i) {
  const s = store.state;
  const idx = seatIndex(s);
  const t = s.tables.find((x) => x.id === tableId);
  const loose = s.guests.filter((g) => !idx.has(g.id)).sort((a, b) => a.name.localeCompare(b.name));
  const list = h('ul', { class: 'list' });
  const draw = (q) => {
    const rows = loose.filter((g) => !q || (g.name + ' ' + g.group).toLowerCase().includes(q));
    list.replaceChildren(...rows.map((g) => h('li', { class: 'item' },
      h('button', { class: 'main', type: 'button', onclick: () => { store.change((st) => seatGuest(st, g.id, tableId, i)); closeModal(); } },
        h('span', { class: 'dot ' + g.side }, initials(g.name)),
        h('span', { class: 'text' }, h('span', { class: 'name' }, g.name), g.group ? h('span', { class: 'meta' }, g.group) : null)))));
    list.hidden = !rows.length;
  };
  draw('');
  openModal(h('div', { class: 'dialog' },
    h('h2', {}, `${t.name}, chair ${i + 1}`),
    loose.length
      ? h('input', { class: 'input', id: 'f-pick', type: 'search', placeholder: 'Find a guest', 'aria-label': 'Find a guest', oninput: (e) => draw(e.target.value.trim().toLowerCase()) })
      : h('p', { class: 'empty-state' }, 'Everyone already has a chair. To move someone here, open them in Guests and choose Pick a chair.'),
    list,
    h('div', { class: 'row spread' }, h('span'), h('button', { class: 'btn quiet', type: 'button', onclick: closeModal }, 'Close'))));
}

/* ---------- Room ---------- */
function layoutView() {
  const s = store.state;
  const add = (shape) => { const t = store.change((st) => addTable(st, shape)); openTable(t.id); };
  const item = (k) => {
    const it = s.layout.items[k];
    const set = (fn) => store.change((st) => { fn(st.layout.items[k]); const x = st.layout.items[k]; [x.x, x.z] = clampToRoom(st, x.x, x.z, ...itemExtent(st, k)); });
    let size = null, meta = { arch: '3.1 m wide, 3.5 m high', lectern: 'From the castle, for speeches', screen: `From the castle, €${CASTLE.projector}` }[k];
    if (k === 'dance') {
      meta = `Room for about ${dancers(it.w, it.d)} dancing at once` + (it.w === CASTLE.dance[0] && it.d === CASTLE.dance[1] ? '. This is the castle’s own floor' : '');
      const now = `${it.w}x${it.d}`;
      const list = DANCE_SIZES.some(([w, d]) => `${w}x${d}` === now) ? DANCE_SIZES : [...DANCE_SIZES, [it.w, it.d]];
      size = h('select', { class: 'input pick', id: 'size-dance', 'aria-label': 'Dance floor size', onchange: (e) => { const [w, d] = e.target.value.split('x').map(Number); set((x) => { x.w = w; x.d = d; }); } },
        list.map(([w, d]) => h('option', { value: `${w}x${d}`, selected: `${w}x${d}` === now }, `${w} × ${d} m` + (w === CASTLE.dance[0] && d === CASTLE.dance[1] ? ' (castle)' : ''))));
    }
    if (k === 'bar') {
      const preset = BAR_SIZES.find(([len]) => len === it.len);
      meta = preset ? preset[1].charAt(0).toUpperCase() + preset[1].slice(1) : '0.8 m deep';
      const list = preset ? BAR_SIZES : [...BAR_SIZES, [it.len, '']];
      size = h('select', { class: 'input pick', id: 'size-bar', 'aria-label': 'Bar length', onchange: (e) => set((x) => { x.len = Number(e.target.value); }) },
        list.map(([len]) => h('option', { value: len, selected: len === it.len }, `${len} m long`)));
    }
    return h('li', { class: 'item' },
      h('label', { class: 'main' },
        h('input', { type: 'checkbox', id: 'item-' + k, checked: it.on, onchange: (e) => set((x) => { x.on = e.target.checked; }) }),
        h('span', { class: 'text' }, h('span', { class: 'name' }, ITEM_NAMES[k]),
          h('span', { class: 'meta' }, meta))),
      it.on ? size : null,
      it.on ? h('button', { class: 'btn small quiet', type: 'button', 'aria-label': `Turn the ${ITEM_NAMES[k].toLowerCase()}`, onclick: () => set((x) => { x.r = (Math.round(x.r / (Math.PI / 4)) + 1) * (Math.PI / 4); }) }, 'Turn') : null);
  };
  return [
    h('p', { class: 'note' }, 'Everything is drawn to scale. Drag tables, the dance floor, the arch and the bar around and between the rooms. Tap a table to name it, size it and see how much floor is left around it.'),
    h('h3', {}, 'Ready-made plans for about 80 guests'),
    h('ul', { class: 'list' }, Object.entries(PRESETS).map(([k, def]) => h('li', { class: 'item' },
      h('span', { class: 'main' }, h('span', { class: 'text' },
        h('span', { class: 'name' }, def.label, def.preferred ? h('span', { class: 'pill ok', style: 'margin-left:8px' }, 'Preferred') : null),
        h('span', { class: 'meta' }, def.hint))),
      h('button', { class: 'btn small' + (def.preferred ? ' primary' : ''), type: 'button', 'aria-label': `Use the plan: ${def.label}`, onclick: () => {
        let moved = 0;
        store.change((st) => { moved = applyPreset(st, k); });
        ui.tableId = null; scene.roomView(); refresh();
        toast(moved ? `Tables replaced. ${plural(moved, 'guest')} need a new chair: use the seat button in Guests.` : 'Tables replaced.', true);
      } }, 'Use')))),
    h('h3', {}, 'Add from the castle’s furniture'),
    h('ul', { class: 'list' }, Object.entries(TABLE_KINDS).map(([k, def]) => h('li', { class: 'item' },
      h('span', { class: 'main' }, h('span', { class: 'text' }, h('span', { class: 'name' }, def.label), h('span', { class: 'meta' }, def.hint))),
      h('button', { class: 'btn small' + (k === 'single' ? ' primary' : ''), type: 'button', 'aria-label': `Add a ${def.label.toLowerCase()}`, onclick: () => add(k) }, 'Add')))),
    stockCard(s),
    h('h3', {}, 'Rooms'),
    h('ul', { class: 'list' },
      [AREAS.fest, AREAS.salon].map((a) => h('li', { class: 'item' }, h('span', { class: 'main' }, h('span', { class: 'text' },
        h('span', { class: 'name' }, a.name), h('span', { class: 'meta' }, `${a.w} × ${a.d} m${a.key === 'salon' ? ', to the right of the Festsaal' : ''}`))))),
      h('li', { class: 'item' },
        h('label', { class: 'main' },
          h('input', { type: 'checkbox', id: 'use-hall', checked: s.layout.hall, onchange: (e) => { const on = e.target.checked; store.change((st) => setHall(st, on)); scene.roomView(); } }),
          h('span', { class: 'text' }, h('span', { class: 'name' }, 'Säulenhalle for the reception'),
            h('span', { class: 'meta' }, `About ${AREAS.hall.w} × ${AREAS.hall.d} m, standing tables, no seating`))))),
    h('h3', {}, 'Tables'),
    h('ul', { class: 'list' }, s.tables.map((t) => {
      const n = t.seats.filter(Boolean).length;
      return h('li', { class: 'item' },
        h('button', { class: 'main', type: 'button', onclick: () => openTable(t.id) },
          h('span', { class: 'text' },
            h('span', { class: 'name' }, t.name),
            h('span', { class: 'meta' }, t.seats.length ? `${t.shape === 'round' ? 'Round, ' : ''}${tableSizeText(t)}, ${n} of ${t.seats.length} seats taken` : `Standing, ${tableSizeText(t)}`))),
        t.seats.length ? h('span', { class: 'pill ' + (n === t.seats.length ? 'ok' : 'waiting') }, n === t.seats.length ? 'Full' : `${t.seats.length - n} free`) : null);
    })),
    h('h3', {}, 'In the rooms'),
    h('ul', { class: 'list' }, Object.keys(ITEM_NAMES).map(item)),
    h('p', { class: 'note' }, 'The castle has a 5 × 4 m mobile dance floor; the other sizes are ones hire companies usually stock. Allow about half a square metre per person dancing, and expect a third to half of your guests on the floor at once.'),
  ];
}

// The plan's furniture counted against what the castle has (wedding folder 2027, page 5).
function stockCard(s) {
  const u = stock(s);
  const line = (used, have, what) => h('li', {}, `${used} of ${have} ${what}`, used > have ? h('small', {}, ' · more than the castle has') : null);
  return h('div', { class: 'card' },
    h('h3', {}, 'Castle stock in this plan'),
    h('ol', { class: 'plain' },
      line(u.tables, CASTLE.tables, 'tables (80 × 120 cm)'),
      line(u.chairs, `about ${CASTLE.chairs}`, 'gold chairs'),
      line(u.standing, CASTLE.standing, `standing tables${u.standing ? `: €${u.standing * CASTLE.standingCover} with covers, €${u.standing * CASTLE.standingPlain} without` : ''}`),
      line(u.tavern, CASTLE.tavern, 'wine tavern sets'),
      u.round ? h('li', {}, `${plural(u.round, 'round table')} to hire elsewhere: the castle has none`) : null),
    u.tables > CASTLE.tables || u.chairs > CASTLE.chairs || u.standing > CASTLE.standing || u.tavern > CASTLE.tavern
      ? h('p', { class: 'alert' }, 'This plan needs more than the castle keeps in the house.') : null);
}

/* ---------- Rules ---------- */
function rulesView() {
  const s = store.state;
  const idx = seatIndex(s);
  const byId = new Map(s.guests.map((g) => [g.id, g]));
  const sorted = [...s.guests].sort((a, b) => a.name.localeCompare(b.name));
  const options = () => sorted.map((g) => h('option', { value: g.id }, g.name));
  const a = h('select', { id: 'rule-a' }, h('option', { value: '' }, 'Choose a guest'), options());
  const type = h('select', { id: 'rule-type' }, h('option', { value: 'together' }, 'sits at the same table as'), h('option', { value: 'apart' }, 'is kept apart from'));
  const b = h('select', { id: 'rule-b' }, h('option', { value: '' }, 'Choose a guest'), options());
  const add = (e) => {
    e.preventDefault();
    if (!a.value || !b.value || a.value === b.value) { toast('Choose two different guests.'); return; }
    store.change((st) => st.rules.push({ id: uid('r'), type: type.value, a: a.value, b: b.value }));
  };
  const words = { ok: 'Kept', broken: 'Broken', waiting: 'Not seated yet' };
  return [
    h('p', { class: 'note' }, 'Say who must share a table and who should not. Automatic seating follows these, and a broken rule is flagged here and in the list.'),
    s.guests.length < 3 ? h('p', { class: 'empty-state' }, 'Add your guests first.') : h('form', { class: 'card', onsubmit: add },
      h('label', { class: 'field' }, 'This guest', a),
      h('label', { class: 'field' }, 'Rule', type),
      h('label', { class: 'field' }, 'This guest', b),
      h('button', { class: 'btn primary', type: 'submit' }, 'Add rule')),
    s.rules.length ? h('ul', { class: 'list' }, s.rules.map((r) => {
      const st = ruleStatus(s, r, idx);
      return h('li', { class: 'item' },
        h('span', { class: 'main' }, h('span', { class: 'text' },
          h('span', { class: 'name' }, `${byId.get(r.a).name} ${r.type === 'together' ? 'with' : 'apart from'} ${byId.get(r.b).name}`),
          h('span', { class: 'meta' }, r.type === 'together' ? 'Same table' : 'Different tables'))),
        h('span', { class: 'pill ' + st }, words[st]),
        h('button', { class: 'btn small quiet', type: 'button', 'aria-label': 'Delete this rule', onclick: () => store.change((x) => { x.rules = x.rules.filter((q) => q.id !== r.id); }) }, 'Delete'));
    })) : null,
  ];
}

/* ---------- List ---------- */
function listView() {
  const s = store.state;
  const st = stats(s);
  const idx = seatIndex(s);
  const byId = new Map(s.guests.map((g) => [g.id, g]));
  const broken = s.rules.filter((r) => ruleStatus(s, r, idx) === 'broken');
  const loose = s.guests.filter((g) => !idx.has(g.id));
  const meals = MEALS.slice(1).map(([k, label]) => [label, s.guests.filter((g) => g.meal === k).length]).filter((m) => m[1]);
  const total = (n, label) => h('div', { class: 'total' }, h('b', {}, String(n)), h('span', {}, label));
  return [
    h('div', { class: 'totals' },
      total(st.guests, 'guests'), total(st.seated, 'seated'), total(st.seats - st.seated, 'free chairs'),
      meals.map(([label, n]) => total(n, label.toLowerCase()))),
    broken.map((r) => h('p', { class: 'alert' }, r.type === 'together'
      ? `${byId.get(r.a).name} and ${byId.get(r.b).name} should share a table but sit apart.`
      : `${byId.get(r.a).name} and ${byId.get(r.b).name} should be kept apart but share ${idx.get(r.a).table.name}.`)),
    loose.length ? h('div', { class: 'card' }, h('h3', {}, `Not seated yet (${loose.length})`), h('p', {}, loose.map((g) => g.name).join(', '))) : null,
    h('button', { class: 'btn primary', type: 'button', onclick: copyList }, 'Copy the seating list'),
    s.tables.filter((t) => t.seats.length).map((t) => h('div', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, t.name),
        h('button', { class: 'btn small quiet', type: 'button', onclick: () => openTable(t.id) }, 'Open')),
      t.seats.some(Boolean)
        ? h('ol', {}, t.seats.map((gid, i) => {
          const g = gid && byId.get(gid);
          const extra = g ? [g.meal !== 'standard' ? mealName(g.meal) : '', g.note].filter(Boolean).join(', ') : '';
          return g ? h('li', { value: i + 1 }, g.name, extra ? h('small', {}, ' · ' + extra) : null) : null;
        }))
        : h('p', { class: 'note' }, 'Nobody here yet.'))),
  ];
}

async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) {
    const area = h('textarea', { id: 'f-copy', rows: 12, readonly: true, value: text });
    openModal(h('div', { class: 'dialog' }, h('h2', {}, 'Copy this text'),
      h('p', { class: 'note' }, 'Your browser did not allow copying. Select the text and copy it.'), area,
      h('div', { class: 'row spread' }, h('span'), h('button', { class: 'btn', type: 'button', onclick: closeModal }, 'Close'))));
    area.select();
  }
}
const copyList = () => copyText(seatingText(store.state), 'Seating list copied.');

/* ---------- settings ---------- */
function settingsDialog() {
  const s = store.state;
  const a = h('input', { id: 'set-a', value: s.layout.a, maxlength: 40 });
  const b = h('input', { id: 'set-b', value: s.layout.b, maxlength: 40 });
  const saving = {
    shared: 'Saved to the shared plan. Everyone you share this page with as Contributor or Editor sees and edits the same seating.',
    connecting: 'Checking for the shared plan…',
    readonly: 'You can look at the shared plan but not change it. Your edits stay on this device. Ask the owner to share the page with you as Contributor.',
    offline: 'The shared plan cannot be reached right now. Your edits are kept on this device.',
    device: 'Saved in this browser on this device. Use the backup below to move the plan to another device.',
  }[store.sync];
  const restore = h('textarea', { id: 'set-restore', rows: 4, placeholder: 'Paste a backup here' });
  let sure = false;
  const reset = h('button', { class: 'btn quiet danger', type: 'button', onclick: () => {
    if (!sure) { sure = true; reset.textContent = 'Yes, clear the guests and reset the room'; return; }
    const fresh = defaultState();
    fresh.layout.a = s.layout.a; fresh.layout.b = s.layout.b;
    fresh.guests[0].name = s.layout.a; fresh.guests[1].name = s.layout.b;
    store.replaceAll(fresh); closeModal(); toast('Started over.', true);
  } }, 'Start over');
  const save = (e) => {
    e.preventDefault();
    const na = a.value.trim() || s.layout.a, nb = b.value.trim() || s.layout.b;
    if (na !== s.layout.a || nb !== s.layout.b) {
      store.change((st) => {
        st.layout.a = na; st.layout.b = nb;
        for (const g of st.guests) { if (g.id === 'g-a') g.name = na; if (g.id === 'g-b') g.name = nb; }
      });
    }
    closeModal();
  };
  openModal(h('form', { class: 'dialog', onsubmit: save },
    h('h2', {}, 'Your wedding'),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, 'Name', a), h('label', { class: 'field grow' }, 'Name', b)),
    h('p', { class: 'note' }, 'The initials go on the dance floor.'),
    h('h3', {}, 'Saving'),
    h('p', { class: 'note' }, saving),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', type: 'button', onclick: () => copyText(JSON.stringify(store.state), 'Backup copied. Keep it somewhere safe.') }, 'Copy a backup')),
    h('label', { class: 'field' }, 'Restore from a backup', restore),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', type: 'button', onclick: () => {
        let data = null;
        try { data = JSON.parse(restore.value); } catch (err) { /* handled below */ }
        if (!data || !Array.isArray(data.tables) || !Array.isArray(data.guests)) { toast('That is not a backup from this page.'); return; }
        store.replaceAll(data); closeModal(); toast('Backup restored.', true);
      } }, 'Restore')),
    h('div', { class: 'row spread' }, reset, h('button', { class: 'btn primary', type: 'submit' }, 'Done'))));
}

/* ---------- dialogs, toast ---------- */
function openModal(node) {
  const m = $('modal');
  m.replaceChildren(node);
  m.hidden = false;
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-modal', 'true');
}
function closeModal() { $('modal').hidden = true; $('modal').textContent = ''; }
$('modal').addEventListener('pointerdown', (e) => { if (e.target === $('modal')) closeModal(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('modal').hidden) closeModal();
  else if (ui.armed) { ui.armed = null; refresh(); }
});

let toastTimer = 0;
function toast(text, undo = false) {
  const t = $('toast');
  t.replaceChildren(h('span', {}, text), undo ? h('button', { type: 'button', onclick: () => { store.undoLast(); t.hidden = true; } }, 'Undo') : null);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3500);
}

/* ---------- wiring ---------- */
$('btn-start').addEventListener('click', () => { ui.mode = 'edit'; ui.sheet = 'half'; scene.still(); refresh(); });
$('btn-done').addEventListener('click', () => { ui.mode = 'view'; ui.armed = ui.tableId = ui.itemId = null; refresh(); scene.roomView(); });
$('btn-undo').addEventListener('click', () => store.undoLast());
$('btn-view').addEventListener('click', () => { if (scene.isTop()) scene.roomView(); else scene.topView(); refresh(); });
$('btn-settings').addEventListener('click', settingsDialog);
$('arming-cancel').addEventListener('click', () => { ui.armed = null; if (!wide.matches) ui.sheet = 'half'; refresh(); });
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  ui.tab = b.dataset.tab; ui.tableId = null;
  if (ui.sheet === 'peek') ui.sheet = 'half';
  refresh();
});

// The sheet handle: tap to step through sizes, or drag up and down.
const order = ['peek', 'half', 'full'];
let grabY = null;
$('grab').addEventListener('pointerdown', (e) => { grabY = e.clientY; $('grab').setPointerCapture(e.pointerId); });
$('grab').addEventListener('pointerup', (e) => {
  if (grabY === null) return;
  const dy = e.clientY - grabY, at = order.indexOf(ui.sheet);
  grabY = null;
  if (Math.abs(dy) < 12) ui.sheet = ui.sheet === 'half' ? 'full' : 'half';
  else ui.sheet = order[Math.max(0, Math.min(2, at + (dy < 0 ? 1 : -1)))];
  refresh();
});
wide.addEventListener('change', refresh);

let warned = '';
store.subscribe((why) => {
  refresh();
  if (why === 'sync' && store.sync !== warned && (store.sync === 'readonly' || store.sync === 'offline')) {
    warned = store.sync;
    toast(store.sync === 'readonly'
      ? 'You can look but not save to the shared plan. Edits stay on this device.'
      : 'The shared plan cannot be reached. Edits stay on this device for now.');
  }
});

refresh();
connect();
