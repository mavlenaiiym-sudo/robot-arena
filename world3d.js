// Жарық, ашық түсті виртуалды сынып-арена (low-poly стилі)
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const M = (color, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough });
const mats = {
  floor: M(0xf6f1e7, 0.9), stripe: M(0xf3dd96, 0.9), wall: M(0xfbfbf8, 0.95), trim: M(0xe7e1d4),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.1, metalness: 0.1, emissive: 0x9fd3ff, emissiveIntensity: 0.35 }),
  frame: M(0xffffff, 0.5), desk: M(0xf5f5f2, 0.6), deskEdge: M(0xb9d97a), leg: M(0xb8bcc6, 0.4),
  laptop: M(0x2b3245, 0.4), screen: new THREE.MeshBasicMaterial({ color: 0x3aa0ff }),
  pot: M(0xe0794f), bush: M(0x5cc96b), bush2: M(0x47b85a), wood: M(0xd9a066), dark: M(0x2b3245)
};
const CHAIR = [0xff6b6b, 0xffc94d, 0x6fcf73, 0x6ab7ff, 0xb18cff, 0xff9ec4];

function box(w, h, d, mat, x, y, z, r = 0) {
  const g = r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}

export function makeLights(scene, size = 22) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe9dcc4, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(-8, 18, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 60 });
  sun.shadow.bias = -0.0005; sun.shadow.radius = 4;
  scene.add(sun);
}

function desk(g, x, z, rot = 0, chairColor = CHAIR[0]) {
  const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = rot;
  d.add(box(1.9, 0.08, 0.95, mats.desk, 0, 0.78, 0, 0.03));
  d.add(box(1.9, 0.03, 0.95, mats.deskEdge, 0, 0.73, 0));
  for (const [lx, lz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) d.add(box(0.05, 0.74, 0.05, mats.leg, lx, 0.37, lz));
  // ноутбук
  d.add(box(0.55, 0.03, 0.38, mats.laptop, 0.1, 0.84, 0.05));
  const scr = box(0.55, 0.36, 0.03, mats.laptop, 0.1, 1.02, -0.14); scr.rotation.x = -0.25; d.add(scr);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), mats.screen); glow.position.set(0.1, 1.02, -0.12); glow.rotation.x = -0.25; d.add(glow);
  // орындық
  const cm = M(chairColor, 0.5);
  const ch = new THREE.Group(); ch.position.set(0, 0, 0.85);
  ch.add(box(0.55, 0.06, 0.5, cm, 0, 0.47, 0, 0.02));
  ch.add(box(0.55, 0.5, 0.05, cm, 0, 0.75, 0.25, 0.02));
  for (const [lx, lz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) ch.add(box(0.04, 0.46, 0.04, mats.leg, lx, 0.23, lz));
  d.add(ch);
  g.add(d); return d;
}

function plant(g, x, z, s = 1) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.scale.setScalar(s);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 20), mats.pot); pot.position.y = 0.27; pot.castShadow = true; p.add(pot);
  for (const [bx, by, bz, r, m] of [[0, 0.85, 0, 0.42, mats.bush], [0.22, 1.15, 0.05, 0.3, mats.bush2], [-0.2, 1.1, -0.05, 0.28, mats.bush], [0, 1.35, 0, 0.24, mats.bush2]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); b.position.set(bx, by, bz); b.castShadow = true; p.add(b);
  }
  g.add(p); return p;
}

function windowOn(g, x, y, z, rotY, w = 2.4, h = 2.2) {
  const wd = new THREE.Group(); wd.position.set(x, y, z); wd.rotation.y = rotY;
  wd.add(box(w + 0.2, h + 0.2, 0.08, mats.frame, 0, 0, 0));
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.glass); gl.position.z = 0.05; wd.add(gl);
  wd.add(box(0.08, h, 0.1, mats.frame, 0, 0, 0.06)); wd.add(box(w, 0.08, 0.1, mats.frame, 0, 0, 0.06));
  g.add(wd);
}

function clock(g, x, y, z) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d');
  k.fillStyle = '#fff'; k.beginPath(); k.arc(64, 64, 60, 0, 7); k.fill(); k.lineWidth = 7; k.strokeStyle = '#2b3245'; k.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.fillStyle = '#2b3245'; k.fillRect(64 + Math.cos(a) * 46 - 2, 64 + Math.sin(a) * 46 - 2, 4, 4); }
  k.lineCap = 'round'; k.lineWidth = 5; k.beginPath(); k.moveTo(64, 64); k.lineTo(64, 30); k.stroke(); k.beginPath(); k.moveTo(64, 64); k.lineTo(90, 70); k.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  m.position.set(x, y, z); g.add(m);
}

// Негізгі бөлме. mini=true — телефонға арналған кішкентай бұрыш
export function makeRoom(scene, { w = 34, d = 24, mini = false } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.floor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // сары жолақтар (видеодағыдай)
  const stripe = (sw, sd, x, z) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), mats.stripe); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.005, z); s.receiveShadow = true; g.add(s); };
  stripe(w, 0.35, 0, d / 2 - 1.2); stripe(w, 0.12, 0, d / 2 - 0.7);
  stripe(0.35, d, -w / 2 + 1.2, 0);
  // қабырғалар
  const H = mini ? 4 : 6.5;
  g.add(box(w, H, 0.3, mats.wall, 0, H / 2, -d / 2));
  g.add(box(0.3, H, d, mats.wall, -w / 2, H / 2, 0));
  g.add(box(w, 0.35, 0.34, mats.trim, 0, 0.17, -d / 2 + 0.02));
  g.add(box(0.34, 0.35, d, mats.trim, -w / 2 + 0.02, 0.17, 0));

  if (mini) {
    windowOn(g, -w / 2 + 0.2, 2.1, -0.6, Math.PI / 2, 1.8, 1.7);
    windowOn(g, 1.8, 2.2, -d / 2 + 0.2, 0, 1.6, 1.5);
    plant(g, -w / 2 + 0.9, -d / 2 + 0.9, 0.9);
    desk(g, w / 2 - 1.6, -d / 2 + 1.2, 0, CHAIR[1]);
    clock(g, -1.2, 3, -d / 2 + 0.17);
    const shelf = box(1.4, 0.08, 0.3, mats.wood, -1.2, 1.9, -d / 2 + 0.3); g.add(shelf);
    const cols = [0xff6b6b, 0x6ab7ff, 0xffc94d, 0x6fcf73];
    cols.forEach((c, i) => g.add(box(0.14, 0.4 - i * 0.04, 0.24, M(c), -1.7 + i * 0.18, 2.14 - i * 0.02, -d / 2 + 0.3)));
    return { group: g };
  }

  // терезелер
  for (const z of [-6, 0, 6]) windowOn(g, -w / 2 + 0.2, 3.2, z, Math.PI / 2);
  clock(g, -11.5, 4.6, -d / 2 + 0.17);
  // тақта (сурет кейін салынады)
  const bc = document.createElement('canvas'); bc.width = 1600; bc.height = 560;
  const boardTex = new THREE.CanvasTexture(bc); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
  g.add(box(12.4, 4.6, 0.12, M(0x6b7387, 0.5), 0, 3.6, -d / 2 + 0.2));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(0, 3.6, -d / 2 + 0.27); g.add(board);
  g.add(box(12.4, 0.12, 0.3, M(0xb8bcc6), 0, 1.28, -d / 2 + 0.3));
  // постер
  const poster = box(2, 2.6, 0.05, M(0xdff1ff), 10.5, 3.6, -d / 2 + 0.17); g.add(poster);
  for (let i = 0; i < 4; i++) g.add(box(1.4, 0.14, 0.02, M(CHAIR[i]), 10.5, 4.4 - i * 0.5, -d / 2 + 0.21));

  // үстелдер шетінде (ортасы — роботтарға бос)
  let ci = 0;
  for (const x of [-13.2, -9.2, 9.2, 13.2]) desk(g, x, -d / 2 + 2.6, 0, CHAIR[ci++ % 6]);
  for (const z of [-3.5, 1.5, 6.5]) desk(g, -w / 2 + 2.3, z, -Math.PI / 2, CHAIR[ci++ % 6]);
  // мұғалім үстелі
  const td = new THREE.Group(); td.position.set(13.8, 0, 3); td.rotation.y = -Math.PI / 2;
  td.add(box(2.6, 0.9, 1.1, mats.wood, 0, 0.45, 0, 0.05));
  td.add(box(0.6, 0.03, 0.4, mats.laptop, -0.5, 0.92, 0)); const gl = box(0.35, 0.35, 0.35, M(0x6ab7ff), 0.6, 1.08, 0, 0.17); g.add(td); td.add(gl);
  // өсімдіктер
  plant(g, -w / 2 + 1, -d / 2 + 1, 1.2); plant(g, w / 2 - 1.2, -d / 2 + 1.1, 1.1); plant(g, -w / 2 + 1.1, d / 2 - 2.2, 1);

  return { group: g, board, boardCanvas: bc, boardTex };
}

// Жарыс жолы: қақпалар мен мәре
export function makeTrack(scene, n, { x0, x1, z0, z1, lanes = [], spacing = 1, theme = 'room' }) {
  const tartan = theme === 'arena';
  const g = new THREE.Group(); scene.add(g);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 4, z1 - z0 + 1.6), new THREE.MeshStandardMaterial({ color: tartan ? 0xffffff : 0xe3ecff, roughness: 0.9 }));
  lane.rotation.x = -Math.PI / 2; lane.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2); lane.receiveShadow = true; g.add(lane);
  // жолақтар: әр роботтың өз жолы
  lanes.forEach((lz, k) => {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 4, spacing * 0.92), new THREE.MeshStandardMaterial({ color: tartan ? (k % 2 ? 0xe2735b : 0xd4664f) : (k % 2 ? 0xd3e0ff : 0xc4d5ff), roughness: 0.9 }));
    st.rotation.x = -Math.PI / 2; st.position.set((x0 + x1) / 2, 0.015, lz); st.receiveShadow = true; g.add(st);
  });
  // СТАРТ сызығы
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, z1 - z0 + 1.2), new THREE.MeshBasicMaterial({ color: 0x2ee6a0 }));
  sl.rotation.x = -Math.PI / 2; sl.position.set(x0 - 0.2, 0.02, (z0 + z1) / 2); g.add(sl);
  const gates = [];
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, fin = i === n;
    const col = fin ? 0xff5a5f : 0x7b8cff;
    const pm = M(col, 0.5);
    const zA = z0 - 1.1, zB = z1 + 1.1, h = fin ? 2.6 : 1.4;
    g.add(box(0.26, h, 0.26, pm, x, h / 2, zA, 0.1)); g.add(box(0.26, 0.6, 0.26, pm, x, 0.3, zB, 0.1));
    if (fin) { g.add(box(0.26, h, 0.26, pm, x, h / 2, zB, 0.1)); g.add(box(0.3, 0.3, zB - zA + 0.2, pm, x, h, (zA + zB) / 2, 0.1)); }
    // жердегі сызық
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, zB - zA), new THREE.MeshBasicMaterial({ color: fin ? 0x222222 : (tartan ? 0xffffff : 0xaab6ff) }));
    line.rotation.x = -Math.PI / 2; line.position.set(x, 0.02, (zA + zB) / 2); g.add(line);
    if (fin) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 512; const k = c.getContext('2d');
      for (let r = 0; r < 32; r++) for (let q = 0; q < 4; q++) { k.fillStyle = (r + q) % 2 ? '#fff' : '#222'; k.fillRect(q * 16, r * 16, 16, 16); }
      const t = new THREE.CanvasTexture(c);
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, zB - zA), new THREE.MeshBasicMaterial({ map: t }));
      cl.rotation.x = -Math.PI / 2; cl.position.set(x + 0.3, 0.021, (zA + zB) / 2); g.add(cl);
    }
    // нөмір тақтайшасы
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const k = c.getContext('2d');
    k.fillStyle = fin ? '#ff5a5f' : '#7b8cff'; k.beginPath(); k.arc(64, 64, 60, 0, 7); k.fill();
    k.fillStyle = '#fff'; k.font = '900 64px system-ui'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(fin ? '🏁' : String(i), 64, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); sp.scale.set(1.3, 1.3, 1); sp.center.set(0.5, 0); sp.position.set(x, h + 0.1, zA); g.add(sp);
    gates.push({ x, sign: sp, mat: pm, base: col });
  }
  return { group: g, gates };
}

export function makePodium(scene) {
  const g = new THREE.Group(); scene.add(g);
  const spec = [{ x: 0, h: 1.6, c: 0xffd23f, n: '1' }, { x: -3, h: 1.1, c: 0xcfd8e6, n: '2' }, { x: 3, h: 0.75, c: 0xf0a868, n: '3' }];
  const tops = spec.map(s => {
    g.add(box(2.8, s.h, 2.6, M(s.c, 0.4), s.x, s.h / 2, 0, 0.12));
    const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d');
    k.fillStyle = '#fff'; k.font = '900 96px system-ui'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(s.n, 64, 70);
    const t = new THREE.CanvasTexture(c);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    lab.position.set(s.x, s.h / 2, 1.32); g.add(lab);
    return new THREE.Vector3(s.x, s.h, 0);
  });
  return { group: g, tops };
}

export function makeConfetti(scene, count = 350) {
  const geo = new THREE.PlaneGeometry(0.12, 0.2);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const cols = [0xffd23f, 0xff5a5f, 0x2ec4b6, 0x7b61ff, 0x5cf2ff, 0x6fcf73].map(c => new THREE.Color(c));
  const P = [];
  for (let i = 0; i < count; i++) {
    im.setColorAt(i, cols[i % cols.length]);
    P.push({ x: (Math.random() - 0.5) * 16, y: 3 + Math.random() * 10, z: (Math.random() - 0.5) * 8, v: 0.8 + Math.random() * 1.5, r: Math.random() * 6 });
  }
  scene.add(im);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  im.tick = (dt, t) => {
    P.forEach((c, i) => {
      c.y -= c.v * dt; if (c.y < 0) c.y = 9 + Math.random() * 3;
      p.set(c.x + Math.sin(t * 2 + c.r) * 0.4, c.y, c.z); e.set(t * 3 + c.r, t * 2 + c.r, 0); q.setFromEuler(e);
      m4.compose(p, q, s); im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

// ---------- Жарыс аренасы (стадион) — сыныптан бөлек орта ----------
export function makeArena(scene, { boardTex = null, mini = false } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const W = mini ? 16 : 80, D = mini ? 12 : 60;
  // шөп, «шабылған» жолақтарымен
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M(0x7fd36e, 0.95));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; grass.receiveShadow = true; g.add(grass);
  const sw = mini ? 2 : 4;
  for (let x = -W / 2, k = 0; x < W / 2; x += sw, k++) if (k % 2) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(sw, D), M(0x74c963, 0.95));
    st.rotation.x = -Math.PI / 2; st.position.set(x + sw / 2, -0.005, 0); st.receiveShadow = true; g.add(st);
  }
  // трибуна (артта) + көрермендер
  const bz = mini ? -4.2 : -13.5, bw = mini ? 14 : 44, tiers = mini ? 3 : 5, step = mini ? 0.5 : 0.8;
  const seatCols = [0x3d5bd9, 0x5b78f0, 0x3d5bd9, 0x5b78f0, 0x3d5bd9];
  for (let i = 0; i < tiers; i++) g.add(box(bw, step * (i + 1), step * 1.3, M(seatCols[i], 0.7), 0, step * (i + 1) / 2, bz - i * step * 1.3));
  const crowdN = mini ? 70 : 340;
  const cg = new THREE.CapsuleGeometry(mini ? 0.13 : 0.2, mini ? 0.18 : 0.3, 3, 8);
  const crowd = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: 0.7 }), crowdN);
  const cc = [0xff6b6b, 0xffc94d, 0x6fcf73, 0x6ab7ff, 0xb18cff, 0xff9ec4, 0xffffff, 0xff8c42].map(c => new THREE.Color(c));
  const seats = [];
  for (let i = 0; i < crowdN; i++) {
    const tier = i % tiers, x = (Math.random() - 0.5) * (bw - 1);
    seats.push({ x, y: step * (tier + 1) + (mini ? 0.22 : 0.35), z: bz - tier * step * 1.3, ph: Math.random() * 6 });
    crowd.setColorAt(i, cc[i % cc.length]);
  }
  crowd.castShadow = true; g.add(crowd);
  // үлкен экран
  if (boardTex) {
    const sy = 9.3, sz = bz - tiers * step * 1.3 - 0.6;
    g.add(box(14.6, 5.5, 0.4, M(0x2b3245, 0.5), 0, sy, sz));
    g.add(box(0.5, sy - 2.6, 0.5, M(0x8a93a6, 0.4), -5, (sy - 2.6) / 2, sz)); g.add(box(0.5, sy - 2.6, 0.5, M(0x8a93a6, 0.4), 5, (sy - 2.6) / 2, sz));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.9), new THREE.MeshBasicMaterial({ map: boardTex }));
    scr.position.set(0, sy, sz + 0.21); g.add(scr);
  }
  // жалаушалар (трибуна алдындағы баннер жіп)
  const fz = bz + (mini ? 0.9 : 1.3), fy = mini ? 1.8 : 2.8;
  const pCols = [0xff5a5f, 0xffd23f, 0x2ec4b6, 0x7b61ff, 0x3a86ff];
  const nF = mini ? 14 : 36;
  for (let i = 0; i < nF; i++) {
    const x = -bw / 2 + 0.6 + i * (bw - 1.2) / (nF - 1);
    const tri = new THREE.Mesh(new THREE.ConeGeometry(mini ? 0.18 : 0.3, mini ? 0.35 : 0.55, 3), M(pCols[i % pCols.length], 0.6));
    tri.rotation.x = Math.PI; tri.position.set(x, fy - Math.sin(i / (nF - 1) * Math.PI) * 0.15, fz); g.add(tri);
  }
  // прожектор мұнаралары
  if (!mini) for (const [x, z] of [[-24, -14], [24, -14], [-24, 14], [24, 14]]) {
    g.add(box(0.5, 12, 0.5, M(0x9aa3b5, 0.4), x, 6, z));
    g.add(box(3, 1.6, 0.6, M(0xf4f6fb, 0.3), x, 12.4, z));
  }
  // бұлттар
  const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const clouds = mini ? [[-5, 6, -10], [5, 7, -11]] : [[-26, 18, -40], [6, 22, -45], [30, 17, -38], [-8, 15, -36]];
  for (const [x, y, z] of clouds) {
    const c = new THREE.Group(); c.position.set(x, y, z);
    for (const [dx, dy, r] of [[0, 0, 2], [2, -0.4, 1.6], [-2, -0.5, 1.5], [1, 0.9, 1.4]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (mini ? 0.6 : 1), 1), cloudM); m.position.set(dx * (mini ? 0.6 : 1), dy, 0); c.add(m); }
    g.add(c);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  g.tick = (t, cheer = 0.3) => {
    seats.forEach((s, i) => { p.set(s.x, s.y + Math.max(0, Math.sin(t * 6 + s.ph)) * 0.18 * cheer, s.z); m4.compose(p, q, sc); crowd.setMatrixAt(i, m4); });
    crowd.instanceMatrix.needsUpdate = true;
  };
  g.tick(0);
  return g;
}
