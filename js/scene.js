// The 3D ballroom. THREE is the global from the three.js script tag.
import { AREAS, WALL, HALL_COLUMNS, itemExtent, tableDims, tableExtent, seatLayout } from './model.js';

const T = window.THREE;
const C = {
  ivory: 0xf3eadb, wood: 0x9a6b45, woodDark: 0x5e4334, gold: 0xd9b25f, wall: 0xd9d0cf,
  curtain: 0xcdb79d, sage: 0x6f8f6a, leaf: 0x4d7350, blush: 0xf1c3c0, peach: 0xf0a07f, white: 0xfbf6ee,
};
const SIDE_HUES = { a: [0xe9a79b, 0xd98f8f, 0xf0bfa6, 0xc98aa0], b: [0x7f95c9, 0x5f79b3, 0x8fb0c9, 0x55668f], both: [0xd9b25f, 0x9db59a, 0xc9a877, 0xb7a3c9] };
const SKIN = [0xf1cfb4, 0xe6b894, 0xd6a17a, 0xb98562, 0x8f6146];
const HAIR = [0x2b211d, 0x4a3426, 0x7a5a3a, 0xb89362, 0x1c1c22, 0x8a8580];

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function createScene(canvas, labelLayer, hooks) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new T.Scene();
  scene.background = canvasTexture(8, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#232a52'); grad.addColorStop(0.55, '#3b3f6f'); grad.addColorStop(1, '#4a4672');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  const camera = new T.PerspectiveCamera(32, 1, 0.5, 200);

  scene.add(new T.HemisphereLight(0xaab0e6, 0x4a3a33, 1.5));
  const sun = new T.DirectionalLight(0xffdcb8, 2.2);
  sun.position.set(12.5, 24, 19);
  sun.target.position.set(3.5, 0, 4);
  scene.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun);
  for (const [x, z] of [[-4.5, -4], [4.5, -4], [10.95, -4]]) {
    const p = new T.PointLight(0xffb070, 40, 13, 2);
    p.position.set(x, 3.4, z);
    scene.add(p);
  }

  const mat = (color, rough = 0.85, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const M = {
    ivory: mat(C.ivory, 0.95), wood: mat(C.wood, 0.55), chair: mat(0xc9a24e, 0.4, 0.55), woodDark: mat(C.woodDark, 0.6), gold: mat(C.gold, 0.35, 0.6),
    wall: mat(C.wall, 0.95), red: mat(0x9c3b3f, 0.95), stone: mat(0xd8d2c8, 0.9), curtain: mat(C.curtain, 0.95), white: mat(C.white, 0.6), marble: mat(0xe9e4dc, 0.3),
    flame: new T.MeshBasicMaterial({ color: 0xffd9a0 }), plain: mat(0xffffff, 0.8),
  };
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(unitBox, m);
    o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    return o;
  };

  /* ---------- rooms ---------- */
  const room = new T.Group();
  scene.add(room);
  const F = AREAS.fest, S = AREAS.salon, HALL = AREAS.hall;
  const left = F.x - F.w / 2, right = S.x + S.w / 2, back = F.z - F.d / 2, front = F.z + F.d / 2;
  const mid = (left + right) / 2, span = right - left;
  function platform(parent, cx, cz, w, d) {
    const plinth = box(w + 1.6, 0.6, d + 1.6, mat(0x565a86, 1), cx, -0.36, cz);
    plinth.castShadow = false;
    parent.add(plinth);
    parent.add(box(w + 0.5, 0.1, d + 0.5, M.gold, cx, -0.06, cz));
  }
  function floorOf(parent, a, texture, tint) {
    const tex = texture.clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(a.w / 4, a.d / 4);
    const m = new T.Mesh(new T.PlaneGeometry(a.w, a.d), new T.MeshStandardMaterial({ map: tex, roughness: 0.5, color: tint }));
    m.rotation.x = -Math.PI / 2; m.position.set(a.x, 0, a.z); m.receiveShadow = true;
    parent.add(m);
  }
  const parquet = canvasTexture(512, 512, drawParquet);
  platform(room, mid, F.z, span, F.d);
  floorOf(room, F, parquet, 0xffffff);
  floorOf(room, S, parquet, 0xe9c4b4);

  const windowTex = canvasTexture(256, 640, drawWindow);
  const windowMat = new T.MeshBasicMaterial({ map: windowTex, transparent: true, toneMapped: false });
  const curtainGeo = new T.LatheGeometry([[0.31, 0], [0.27, 1.1], [0.13, 2.15], [0.34, 3.6], [0.36, 5.6]].map(([x, y]) => new T.Vector2(x, y)), 9);
  const bulbGeo = new T.SphereGeometry(0.13, 10, 8);
  function buildWall(length, count, wallMat) {
    const g = new T.Group();
    const H = WALL.h;
    const slab = box(length + 0.4, H, 0.4, wallMat, 0, H / 2, -0.2);
    slab.castShadow = false; // a wall you look over should not darken the tables
    g.add(slab);
    g.add(box(length + 0.5, 0.16, 0.5, M.gold, 0, H - 0.75, -0.15));
    g.add(box(length + 0.6, 0.3, 0.62, M.white, 0, H + 0.1, -0.2));
    g.add(box(length + 0.4, 0.3, 0.5, M.white, 0, 0.15, -0.18));
    const step = length / count;
    for (let i = 0; i < count; i++) {
      const x = -length / 2 + step * (i + 0.5);
      const win = new T.Mesh(new T.PlaneGeometry(2.1, 5.25), windowMat);
      win.position.set(x, 3.2, 0.015);
      g.add(win);
      for (const s of [-1, 1]) {
        const cur = new T.Mesh(curtainGeo, M.curtain);
        cur.scale.set(1, 1, 0.42); cur.position.set(x + s * 1.2, 0.3, 0.2); cur.castShadow = true;
        g.add(cur);
        g.add(box(0.34, 0.09, 0.2, M.gold, x + s * 1.2, 2.45, 0.2));
      }
      if (i < count - 1) {
        const px = x + step / 2;
        g.add(box(0.5, H - 0.9, 0.16, M.white, px, (H - 0.9) / 2, 0.06));
        g.add(box(0.14, 0.3, 0.14, M.gold, px, 3.0, 0.2));
        const bulb = new T.Mesh(bulbGeo, M.flame);
        bulb.scale.y = 1.5; bulb.position.set(px, 3.32, 0.24);
        g.add(bulb);
      }
    }
    room.add(g);
    return g;
  }
  // Outer walls disappear when you look at the rooms from behind them.
  const walls = [
    { g: buildWall(F.w, 4, M.wall), show: (p) => p.z > back },
    { g: buildWall(S.w, 2, M.red), show: (p) => p.z > back },
    { g: buildWall(F.d, 2, M.wall), show: (p) => p.x > left },
    { g: buildWall(S.d, 2, M.red), show: (p) => p.x < right },
  ];
  walls[0].g.position.set(F.x, 0, back);
  walls[1].g.position.set(S.x, 0, back);
  walls[2].g.position.set(left, 0, F.z); walls[2].g.rotation.y = Math.PI / 2;
  walls[3].g.position.set(right, 0, S.z); walls[3].g.rotation.y = -Math.PI / 2;
  // The wall between Festsaal and Roter Salon, cut low so you see both rooms,
  // with a doorway in the middle.
  const px = F.x + F.w / 2 + WALL.gap / 2, door = 1.8;
  for (const s of [-1, 1]) {
    const len = (F.d - door) / 2;
    room.add(box(WALL.gap, 1.1, len, M.wall, px, 0.55, F.z + s * (door / 2 + len / 2)));
    room.add(box(WALL.gap + 0.08, 0.08, len + 0.04, M.gold, px, 1.14, F.z + s * (door / 2 + len / 2)));
  }
  room.add(box(WALL.gap, 0.02, door, M.woodDark, px, 0.01, F.z));

  // Säulenhalle: a stone floor and two rows of columns, shown only when used.
  const hall = new T.Group();
  scene.add(hall);
  platform(hall, HALL.x, HALL.z, HALL.w, HALL.d);
  floorOf(hall, HALL, canvasTexture(256, 256, drawStone), 0xffffff);
  const colGeo = new T.CylinderGeometry(0.28, 0.32, 4.2, 20);
  for (const [cx, cz] of HALL_COLUMNS) {
    const col = new T.Mesh(colGeo, M.stone);
    col.position.set(cx, 2.1, cz); col.castShadow = col.receiveShadow = true;
    hall.add(col);
    hall.add(box(0.8, 0.25, 0.8, M.stone, cx, 0.125, cz));
    hall.add(box(0.8, 0.22, 0.8, M.stone, cx, 4.3, cz));
  }

  /* ---------- instanced pools ---------- */
  const dummy = new T.Object3D(), mA = new T.Matrix4(), mB = new T.Matrix4(), col = new T.Color();
  function pool(geo, material, shadow = true) {
    const p = { mesh: null, cap: 0, n: 0 };
    p.begin = (need) => {
      if (need > p.cap || !p.mesh) {
        if (p.mesh) { scene.remove(p.mesh); p.mesh.dispose(); }
        p.cap = Math.ceil(need * 1.3) + 8;
        p.mesh = new T.InstancedMesh(geo, material, p.cap);
        p.mesh.castShadow = shadow; p.mesh.receiveShadow = true; p.mesh.frustumCulled = false;
        scene.add(p.mesh);
      }
      p.n = 0;
    };
    p.add = (matrix, color) => {
      p.mesh.setMatrixAt(p.n, matrix);
      if (color !== undefined) p.mesh.setColorAt(p.n, col.set(color));
      return p.n++;
    };
    p.end = () => {
      p.mesh.count = p.n;
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
      p.mesh.boundingSphere = null; p.mesh.boundingBox = null;
    };
    return p;
  }
  const part = (w, h, d, x, y, z) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(w, h, d));
  const CHAIR = [
    part(0.04, 0.46, 0.04, -0.18, 0.23, -0.18), part(0.04, 0.46, 0.04, 0.18, 0.23, -0.18),
    part(0.04, 0.95, 0.04, -0.18, 0.475, 0.19), part(0.04, 0.95, 0.04, 0.18, 0.475, 0.19),
    part(0.42, 0.04, 0.42, 0, 0.46, 0), part(0.4, 0.05, 0.035, 0, 0.93, 0.19),
    part(0.36, 0.03, 0.03, 0, 0.8, 0.19), part(0.36, 0.03, 0.03, 0, 0.68, 0.19),
  ];
  const CUSHION = part(0.38, 0.05, 0.38, 0, 0.5, 0);
  const pools = {
    wood: pool(unitBox, M.chair),
    cushion: pool(unitBox, M.plain),
    charger: pool(new T.CylinderGeometry(0.17, 0.17, 0.012, 20), M.gold, false),
    plate: pool(new T.CylinderGeometry(0.125, 0.11, 0.02, 20), M.white, false),
    body: pool(new T.CapsuleGeometry(0.17, 0.3, 4, 10), M.plain),
    head: pool(new T.SphereGeometry(0.12, 14, 10), M.plain),
    hair: pool(new T.SphereGeometry(0.128, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M.plain),
  };
  let seatRefs = [];   // cushion instance -> { tableId, idx }
  let bodyRefs = [];   // body instance -> { tableId, idx }

  /* ---------- tables ---------- */
  const tableGroups = new Map();
  const bloomGeo = new T.IcosahedronGeometry(1, 0);
  const bloomMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const candleGeo = new T.CylinderGeometry(0.018, 0.018, 0.3, 6);
  const flameGeo = new T.SphereGeometry(0.03, 6, 6);
  function blooms(count, seed, place) {
    const r = rng(seed);
    const mesh = new T.InstancedMesh(bloomGeo, bloomMat, count);
    const palette = [C.leaf, C.sage, C.leaf, C.white, C.white, C.blush, C.peach, C.sage];
    for (let i = 0; i < count; i++) {
      const [x, y, z, s] = place(r, i);
      dummy.position.set(x, y, z); dummy.rotation.set(r() * 3, r() * 3, r() * 3); dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(palette[Math.floor(r() * palette.length)]));
    }
    mesh.castShadow = true;
    return mesh;
  }
  function centerpiece(g, x, z, seed) {
    const stand = new T.Mesh(new T.CylinderGeometry(0.03, 0.09, 0.26, 10), M.gold);
    stand.position.set(x, 0.89, z); g.add(stand);
    const b = blooms(16, seed, (r) => {
      const a = r() * 6.28, u = r();
      return [x + Math.cos(a) * 0.17 * u, 1.06 + (r() - 0.3) * 0.16, z + Math.sin(a) * 0.17 * u, 0.06 + r() * 0.05];
    });
    g.add(b);
    for (const s of [-1, 1]) {
      const c = new T.Mesh(candleGeo, M.gold); c.position.set(x + s * 0.3, 0.91, z + s * 0.12); g.add(c);
      const f = new T.Mesh(flameGeo, M.flame); f.position.set(x + s * 0.3, 1.08, z + s * 0.12); g.add(f);
    }
  }
  function buildTable(t) {
    const g = new T.Group();
    const d = tableDims(t);
    const seed = hash(t.id);
    if (t.shape === 'standing') {
      const pts = [[0.22, 0.03], [0.14, 0.55], [0.3, 1.02], [0.4, 1.1], [0, 1.1]].map(([x, y]) => new T.Vector2(x, y));
      const cloth = new T.Mesh(new T.LatheGeometry(pts, 24), M.ivory);
      cloth.castShadow = cloth.receiveShadow = true;
      g.add(cloth);
      g.add(box(0.5, 0.05, 0.03, M.gold, 0, 0.56, 0.15));
      const f = new T.Mesh(flameGeo, M.flame); f.position.set(0, 1.2, 0); g.add(f);
      const c = new T.Mesh(candleGeo, M.gold); c.scale.y = 0.4; c.position.set(0, 1.14, 0); g.add(c);
    } else if (t.shape === 'round') {
      const R = d.radius;
      const pts = [[R + 0.1, 0.03], [R + 0.06, 0.4], [R + 0.02, 0.72], [R, 0.76], [0, 0.76]].map(([x, y]) => new T.Vector2(x, y));
      const cloth = new T.Mesh(new T.LatheGeometry(pts, 40), M.ivory);
      cloth.castShadow = cloth.receiveShadow = true;
      g.add(cloth);
      centerpiece(g, 0, 0, seed);
    } else if (t.shape === 'tavern') {
      // Wine tavern set: a bare wooden table with a bench on each side.
      g.add(box(d.len, 0.05, d.wid, M.wood, 0, 0.75, 0));
      for (const sx of [-1, 1]) g.add(box(0.06, 0.73, d.wid - 0.1, M.woodDark, sx * (d.len / 2 - 0.3), 0.365, 0));
      for (const sz of [-1, 1]) {
        g.add(box(d.len, 0.04, 0.26, M.wood, 0, 0.46, sz * (d.wid / 2 + 0.32)));
        for (const sx of [-1, 1]) g.add(box(0.05, 0.44, 0.22, M.woodDark, sx * (d.len / 2 - 0.3), 0.22, sz * (d.wid / 2 + 0.32)));
      }
    } else {
      g.add(box(d.len, 0.76, d.wid, M.ivory, 0, 0.38, 0));
      if (t.shape === 'head' || d.wid > 1) {
        const n = Math.max(1, Math.round(d.len / 1.6));
        for (let i = 0; i < n; i++) centerpiece(g, (i - (n - 1) / 2) * 1.5, t.shape === 'head' ? 0.15 : 0, seed + i);
      } else {
        // A narrow table gets a low runner of greenery and candles between the plates.
        g.add(blooms(Math.round(d.len * 14), seed, (r) => [(r() - 0.5) * (d.len - 0.3), 0.79 + r() * 0.04, (r() - 0.5) * 0.1, 0.035 + r() * 0.035]));
        for (let x = -d.len / 2 + 0.6; x < d.len / 2 - 0.3; x += 1.2) {
          const c = new T.Mesh(candleGeo, M.gold); c.position.set(x, 0.91, 0); g.add(c);
          const f = new T.Mesh(flameGeo, M.flame); f.position.set(x, 1.08, 0); g.add(f);
        }
      }
    }
    return g;
  }

  /* ---------- decor ---------- */
  const items = {};
  let monogram = '';
  function buildDance(a, b, w, d) {
    const g = new T.Group();
    const tex = canvasTexture(1024, Math.round(1024 * d / w), (c, cw, ch) => drawDance(c, cw, ch, a, b));
    tex.anisotropy = 4;
    g.add(box(w + 0.3, 0.05, d + 0.3, M.wood, 0, 0.025, 0));
    const top = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.055; top.receiveShadow = true;
    g.add(top);
    return g;
  }
  function buildArch() {
    const g = new T.Group();
    g.add(blooms(300, 77, (r, i) => {
      const u = i / 300;
      let x, y;
      if (u < 0.3) { x = -1.55; y = (u / 0.3) * 1.9; }
      else if (u > 0.7) { x = 1.55; y = ((1 - u) / 0.3) * 1.9; }
      else { const a = ((u - 0.3) / 0.4) * Math.PI; x = -Math.cos(a) * 1.55; y = 1.9 + Math.sin(a) * 1.55; }
      const fat = y < 0.7 ? 0.42 : 0.24;
      return [x + (r() - 0.5) * fat, y + (r() - 0.5) * 0.25 + 0.1, (r() - 0.5) * fat, 0.1 + r() * 0.1];
    }));
    for (const s of [-1, 1]) {
      const p = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.9, 12), M.white);
      p.position.set(s * 2.1, 0.45, 0.45); p.castShadow = true; g.add(p);
      g.add(blooms(40, 90 + s, (r) => {
        const a = r() * 6.28, u = r();
        return [s * 2.1 + Math.cos(a) * 0.3 * u, 1.05 + r() * 0.35, 0.45 + Math.sin(a) * 0.3 * u, 0.09 + r() * 0.07];
      }));
    }
    return g;
  }
  function buildBar(len) {
    const g = new T.Group();
    g.add(box(len - 0.15, 1.0, 0.65, M.wood, 0, 0.5, 0));
    g.add(box(len, 0.07, 0.8, M.marble, 0, 1.035, 0));
    const r = rng(5);
    const glass = [mat(0x3f6b4a, 0.2), mat(0xc98f3c, 0.2), mat(0xe9e2cf, 0.2)];
    for (let i = 0; i < Math.min(9, Math.round(len * 3)); i++) {
      const bottle = new T.Mesh(new T.CylinderGeometry(0.025, 0.05, 0.32, 8), glass[i % 3]);
      bottle.position.set(-len / 2 + 0.25 + i * 0.16 + r() * 0.05, 1.23, -0.15 + r() * 0.12);
      bottle.castShadow = true;
      g.add(bottle);
    }
    g.add(blooms(26, 31, (q) => [len / 2 - 0.4 + (q() - 0.5) * 0.4, 1.15 + q() * 0.25, (q() - 0.5) * 0.4, 0.07 + q() * 0.06]));
    return g;
  }

  function buildLectern() {
    const g = new T.Group();
    g.add(box(0.5, 0.06, 0.45, M.woodDark, 0, 0.03, 0));
    g.add(box(0.12, 1.05, 0.12, M.wood, 0, 0.55, 0));
    const top = box(0.6, 0.04, 0.45, M.wood, 0, 1.12, 0);
    top.rotation.x = 0.3;
    g.add(top);
    return g;
  }
  function buildScreen() {
    const g = new T.Group();
    for (const sx of [-1, 1]) g.add(box(0.05, 2.6, 0.05, M.woodDark, sx * 1.15, 1.3, 0));
    g.add(box(2.4, 1.5, 0.03, M.white, 0, 1.8, 0));
    g.add(box(1.0, 0.04, 0.5, M.woodDark, 0, 0.02, 0));
    return g;
  }

  const ring = new T.Mesh(new T.RingGeometry(0.94, 1, 64), new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; ring.visible = false;
  scene.add(ring);

  /* ---------- sync with the plan ---------- */
  let last = null;
  let labels = [];
  function sync(state, ui) {
    last = { state, ui };
    const byId = new Map(state.guests.map((g) => [g.id, g]));

    // decor
    hall.visible = !!state.layout.hall;
    if (hallOn !== hall.visible) { hallOn = hall.visible; if (!touched) { cam.target.z = homeZ(); cam.dist = fitDist(); } }
    const di = state.layout.items.dance, barLen = state.layout.items.bar.len;
    const mono = [state.layout.a, state.layout.b, di.w, di.d].join('|');
    if (items.bar && items.bar.userData.len !== barLen) { scene.remove(items.bar); items.bar = null; }
    if (mono !== monogram && items.dance) { scene.remove(items.dance); items.dance = null; }
    monogram = mono;
    if (!items.dance) { items.dance = buildDance(state.layout.a, state.layout.b, di.w, di.d); items.dance.userData = { kind: 'item', id: 'dance' }; scene.add(items.dance); }
    if (!items.arch) { items.arch = buildArch(); items.arch.userData = { kind: 'item', id: 'arch' }; scene.add(items.arch); }
    if (!items.bar) { items.bar = buildBar(barLen); items.bar.userData = { kind: 'item', id: 'bar', len: barLen }; scene.add(items.bar); }
    if (!items.lectern) { items.lectern = buildLectern(); items.lectern.userData = { kind: 'item', id: 'lectern' }; scene.add(items.lectern); }
    if (!items.screen) { items.screen = buildScreen(); items.screen.userData = { kind: 'item', id: 'screen' }; scene.add(items.screen); }
    for (const k of Object.keys(items)) {
      const it = state.layout.items[k];
      items[k].visible = !!it.on;
      items[k].position.set(it.x, 0, it.z);
      items[k].rotation.y = it.r;
    }

    // tables
    const alive = new Set();
    let seats = 0, people = 0;
    for (const t of state.tables) {
      alive.add(t.id);
      const key = [t.shape, t.seats.length, t.len, t.wid].join('|');
      let g = tableGroups.get(t.id);
      if (!g || g.userData.key !== key) {
        if (g) scene.remove(g);
        g = buildTable(t);
        g.userData = { kind: 'table', id: t.id, key };
        tableGroups.set(t.id, g);
        scene.add(g);
      }
      g.position.set(t.x, 0, t.z);
      g.rotation.y = t.r;
      seats += t.seats.length;
      people += t.seats.filter((id) => id && byId.has(id)).length;
    }
    for (const [id, g] of tableGroups) if (!alive.has(id)) { scene.remove(g); tableGroups.delete(id); }

    // chairs, place settings, people
    pools.wood.begin(seats * CHAIR.length); pools.cushion.begin(seats);
    pools.charger.begin(seats); pools.plate.begin(seats);
    pools.body.begin(people); pools.head.begin(people); pools.hair.begin(people);
    seatRefs = []; bodyRefs = [];
    labels = [];
    const arming = !!ui.armed;
    for (const t of state.tables) {
      const lay = seatLayout(t);
      const tableM = new T.Matrix4().makeRotationY(t.r).setPosition(t.x, 0, t.z);
      lay.forEach((s, i) => {
        dummy.position.set(s.x, 0, s.z); dummy.rotation.set(0, s.rot, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
        mA.multiplyMatrices(tableM, dummy.matrix);
        if (t.shape !== 'tavern') for (const p of CHAIR) pools.wood.add(mB.multiplyMatrices(mA, p));
        const gid = t.seats[i];
        const guest = gid && byId.get(gid);
        pools.cushion.add(mB.multiplyMatrices(mA, CUSHION), arming && !guest ? 0xfff0a8 : t.shape === 'tavern' ? 0xb98a5e : 0xdcc49a);
        seatRefs.push({ tableId: t.id, idx: i });
        dummy.position.set(0, 0.772, t.shape === 'round' ? -0.62 : t.shape === 'tavern' ? -0.44 : -0.58); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        pools.charger.add(mB.multiplyMatrices(mA, dummy.matrix));
        dummy.position.y = 0.786; dummy.updateMatrix();
        pools.plate.add(mB.multiplyMatrices(mA, dummy.matrix));
        if (!guest) return;
        const h = hash(gid);
        let outfit = SIDE_HUES[guest.side][h % 4], hair = HAIR[(h >>> 3) % HAIR.length];
        if (gid === 'g-a') outfit = 0xffffff;
        if (gid === 'g-b') outfit = 0x2a2f45;
        dummy.position.set(0, 0.8, -0.04); dummy.updateMatrix();
        pools.body.add(mB.multiplyMatrices(mA, dummy.matrix), outfit);
        bodyRefs.push({ tableId: t.id, idx: i });
        dummy.position.set(0, 1.2, -0.05); dummy.updateMatrix();
        mB.multiplyMatrices(mA, dummy.matrix);
        pools.head.add(mB, SKIN[(h >>> 7) % SKIN.length]);
        dummy.rotation.set(0.35, 0, 0); dummy.updateMatrix();
        pools.hair.add(mB.multiplyMatrices(mA, dummy.matrix), hair);
        if (ui.tableId === t.id) {
          const v = new T.Vector3(0, 1.55, 0).applyMatrix4(mA);
          labels.push({ kind: 'guest', pos: v, text: guest.name.split(/\s+/)[0] });
        }
      });
      const filled = t.seats.filter((id) => id && byId.has(id)).length;
      if (t.seats.length || ui.tableId === t.id) labels.push({
        kind: 'table', id: t.id, pos: new T.Vector3(t.x, ui.tableId === t.id ? 2.3 : 1.55, t.z),
        text: t.name, count: t.seats.length ? filled + '/' + t.seats.length : '', full: filled === t.seats.length, on: ui.tableId === t.id,
      });
    }
    for (const p of Object.values(pools)) p.end();
    for (const a of [F, S, ...(state.layout.hall ? [HALL] : [])]) {
      labels.push({ kind: 'area', pos: new T.Vector3(a.x, 0.05, a.z + a.d / 2 + 0.55), text: `${a.name} · ${a.w} × ${a.d} m` });
    }

    // selection ring
    const selT = ui.tableId && state.tables.find((t) => t.id === ui.tableId);
    const selI = ui.itemId && state.layout.items[ui.itemId];
    if (selT) { const [hx, hz] = tableExtent(selT); ring.visible = true; ring.position.set(selT.x, 0.07, selT.z); ring.scale.set(hx + 0.2, hz + 0.2, 1); }
    else if (selI && selI.on) { ring.visible = true; ring.position.set(selI.x, 0.07, selI.z); const [hx, hz] = itemExtent(state, ui.itemId); ring.scale.set(hx + 0.3, hz + 0.3, 1); }
    else ring.visible = false;

    buildLabels();
    dirty = true;
  }

  /* ---------- labels ---------- */
  function buildLabels() {
    labelLayer.textContent = '';
    for (const l of labels) {
      const el = document.createElement('div');
      el.className = 'lbl lbl-' + l.kind + (l.on ? ' on' : '') + (l.full ? ' full' : '');
      const name = document.createElement('span');
      name.textContent = l.text;
      el.append(name);
      if (l.count) { const c = document.createElement('i'); c.textContent = l.count; el.append(c); }
      labelLayer.append(el);
      l.el = el;
    }
  }
  const pv = new T.Vector3();
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const l of labels) {
      pv.copy(l.pos).project(camera);
      const show = pv.z < 1 && pv.x > -1.1 && pv.x < 1.1 && pv.y > -1.1 && pv.y < 1.1;
      l.el.style.display = show ? '' : 'none';
      if (show) l.el.style.transform = `translate(-50%,-50%) translate(${((pv.x + 1) / 2 * w).toFixed(1)}px,${((1 - pv.y) / 2 * h).toFixed(1)}px)`;
    }
  }

  /* ---------- camera ---------- */
  let hallOn = false, touched = false;
  const homeZ = () => (hallOn ? 6 : 0.3);
  const cam = { az: 0.5, pol: 0.9, dist: 26, target: new T.Vector3(mid, 0.5, 0.3) };
  let goal = null, dirty = true, spin = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fitDist = () => (hallOn ? 1.6 : 1) * (camera.aspect >= 1.2 ? 27 : 27 + (1.2 - camera.aspect) * 14);
  function applyCamera() {
    const s = Math.sin(cam.pol);
    camera.position.set(cam.target.x + cam.dist * s * Math.sin(cam.az), cam.target.y + cam.dist * Math.cos(cam.pol), cam.target.z + cam.dist * s * Math.cos(cam.az));
    camera.lookAt(cam.target);
    for (const w of walls) w.g.visible = w.show(camera.position);
  }
  function flyTo(g) { goal = { ...g }; spin = false; dirty = true; }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!touched) cam.dist = fitDist();
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);

  /* ---------- pointer: look around, tap to pick, drag to move ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  const pointers = new Map();
  let drag = null, down = null, pinch = null;
  const setRay = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };
  function pick(e) {
    setRay(e);
    let best = null;
    const consider = (list, make) => { const h = ray.intersectObjects(list, true)[0]; if (h && (!best || h.distance < best.distance)) best = { distance: h.distance, ...make(h) }; };
    if (pools.cushion.mesh) consider([pools.cushion.mesh], (h) => ({ kind: 'seat', ...seatRefs[h.instanceId] }));
    if (pools.body.mesh) consider([pools.body.mesh], (h) => ({ kind: 'seat', ...bodyRefs[h.instanceId] }));
    consider([...tableGroups.values()], (h) => ({ kind: 'table', id: owner(h.object).id }));
    consider(Object.values(items).filter((o) => o && o.visible), (h) => ({ kind: 'item', id: owner(h.object).id }));
    return best;
  }
  const owner = (o) => { while (o && !(o.userData && o.userData.kind)) o = o.parent; return o ? o.userData : {}; };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    spin = false; goal = null;
    if (pointers.size === 1) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, pan: e.button === 2 || e.shiftKey };
      const p = hooks.canDrag() ? pick(e) : null;
      if (p && p.kind !== 'floor') {
        const target = p.kind === 'item' ? { kind: 'item', id: p.id } : { kind: 'table', id: p.kind === 'seat' ? p.tableId : p.id };
        const pos = hooks.positionOf(target);
        if (pos && ray.ray.intersectPlane(ground, hit)) drag = { ...target, dx: pos.x - hit.x, dz: pos.z - hit.z, started: false };
      }
    } else if (pointers.size === 2) {
      if (drag && drag.started) hooks.onDragEnd();
      drag = null; down = null;
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoom(pinch.d / Math.max(1, d));
      pan(mx - pinch.mx, my - pinch.my);
      pinch = { d, mx, my };
      touched = true;
      return;
    }
    if (!down) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return;
    down.moved = true; touched = true;
    if (drag) {
      if (!drag.started) { drag.started = true; hooks.onDragStart(drag); }
      setRay(e);
      if (ray.ray.intersectPlane(ground, hit)) hooks.onDrag(drag, Math.round((hit.x + drag.dx) * 10) / 10, Math.round((hit.z + drag.dz) * 10) / 10);
      return;
    }
    if (down.pan) pan(dx, dy);
    else {
      cam.az -= dx * 0.006;
      cam.pol = Math.max(0.05, Math.min(1.45, cam.pol - dy * 0.005));
      dirty = true;
    }
  });
  const up = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && drag.started) hooks.onDragEnd();
    else if (down && !down.moved && performance.now() - down.t < 500 && e.type === 'pointerup') hooks.onTap(pick(e) || { kind: 'floor' });
    drag = null; down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); spin = false; goal = null; touched = true; zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  function zoom(f) { cam.dist = Math.max(6, Math.min(90, cam.dist * f)); dirty = true; }
  function pan(dx, dy) {
    const k = cam.dist * 0.0016;
    const cx = Math.cos(cam.az), sx = Math.sin(cam.az);
    cam.target.x = Math.max(-10, Math.min(17, cam.target.x - (dx * cx + dy * sx) * k));
    cam.target.z = Math.max(-7, Math.min(20, cam.target.z - (-dx * sx + dy * cx) * k));
    dirty = true;
  }

  /* ---------- loop ---------- */
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (spin) { cam.az += dt * 0.035; dirty = true; }
    if (goal) {
      const k = 1 - Math.exp(-dt * 6);
      let far = 0;
      for (const key of ['az', 'pol', 'dist']) if (goal[key] !== undefined) { cam[key] += (goal[key] - cam[key]) * k; far += Math.abs(goal[key] - cam[key]); }
      if (goal.x !== undefined) { cam.target.x += (goal.x - cam.target.x) * k; cam.target.z += (goal.z - cam.target.z) * k; far += Math.abs(goal.x - cam.target.x) + Math.abs(goal.z - cam.target.z); }
      if (far < 0.01) goal = null;
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      applyCamera();
      renderer.render(scene, camera);
      placeLabels();
    }
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { monogram = ''; if (last) sync(last.state, last.ui); });

  return {
    sync,
    resize,
    topView: () => { touched = true; flyTo({ az: 0, pol: 0.06, dist: fitDist() * 1.3, x: mid, z: homeZ() }); },
    roomView: () => { touched = true; flyTo({ az: 0.5, pol: 0.9, dist: fitDist(), x: mid, z: homeZ() }); },
    focus: (x, z) => { touched = true; flyTo({ dist: Math.min(cam.dist, 13), pol: Math.max(0.55, Math.min(cam.pol, 0.95)), x, z }); },
    still: () => { spin = false; },
    isTop: () => (goal && goal.pol !== undefined ? goal.pol : cam.pol) < 0.3,
  };
}

/* ---------- painted textures ---------- */
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function drawParquet(g, w, h) {
  const r = rng(11);
  g.fillStyle = '#5f4a40'; g.fillRect(0, 0, w, h);
  const rows = 8, ph = h / rows;
  for (let y = 0; y < rows; y++) {
    let x = -r() * 160;
    while (x < w) {
      const len = 150 + r() * 130, v = 78 + r() * 22;
      g.fillStyle = `rgb(${v + 22},${v},${v - 10})`;
      g.fillRect(x + 1, y * ph + 1, len - 2, ph - 2);
      x += len;
    }
  }
}

function drawStone(g, w, h) {
  const r = rng(21);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    const v = ((x + y) % 2 ? 196 : 222) + r() * 8;
    g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
    g.fillRect(x * w / 2, y * h / 2, w / 2, h / 2);
  }
}

function drawWindow(g, w, h) {
  const r = w / 2 - 8, top = r + 8;
  const shape = () => { g.beginPath(); g.moveTo(8, h - 6); g.lineTo(8, top); g.arc(w / 2, top, r, Math.PI, 0); g.lineTo(w - 8, h - 6); g.closePath(); };
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#22388f'); sky.addColorStop(0.45, '#4856a8'); sky.addColorStop(0.78, '#a986b0'); sky.addColorStop(1, '#f3b08c');
  shape(); g.fillStyle = sky; g.fill();
  g.save(); shape(); g.clip();
  g.strokeStyle = '#efe9e4'; g.lineWidth = 5;
  for (const x of [w / 3, (2 * w) / 3]) { g.beginPath(); g.moveTo(x, top); g.lineTo(x, h); g.stroke(); }
  for (let y = top; y < h; y += (h - top) / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(w / 2, top); g.lineTo(w / 2 + Math.cos(a) * r, top + Math.sin(a) * r); g.stroke(); }
  g.beginPath(); g.arc(w / 2, top, r * 0.36, Math.PI, 0); g.stroke();
  g.restore();
  shape(); g.strokeStyle = '#f4efe9'; g.lineWidth = 12; g.stroke();
}

function drawDance(g, w, h, a, b) {
  g.fillStyle = '#e2b58c'; g.fillRect(0, 0, w, h);
  const cols = 8, cw = w / cols, step = 46;
  const r = rng(3);
  for (let c = 0; c < cols; c++) {
    const dir = c % 2 ? 1 : -1;
    for (let y = -cw; y < h + cw; y += step) {
      const v = r() * 26;
      g.fillStyle = `rgb(${232 - v},${186 - v},${146 - v})`;
      g.beginPath();
      g.moveTo(c * cw, y); g.lineTo((c + 1) * cw, y + dir * cw * 0.6);
      g.lineTo((c + 1) * cw, y + dir * cw * 0.6 + step - 3); g.lineTo(c * cw, y + step - 3);
      g.closePath(); g.fill();
    }
  }
  g.strokeStyle = '#9b6a44'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  const text = `${(a || 'K').trim().charAt(0).toUpperCase()}&${(b || 'V').trim().charAt(0).toUpperCase()}`;
  g.fillStyle = 'rgba(92,52,30,0.82)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const u = Math.min(w, h) / 1024;
  g.font = `500 ${250 * u}px "Bodoni Moda", "Didot", Georgia, serif`;
  g.fillText(text, w / 2, h / 2 + 10 * u);
  g.fillRect(w / 2 - 190 * u, h / 2 - 150 * u, 380 * u, 4);
  g.fillRect(w / 2 - 190 * u, h / 2 + 160 * u, 380 * u, 4);
}
