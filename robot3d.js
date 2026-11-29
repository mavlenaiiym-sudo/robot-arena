// Ақ, сүйкімді 3D робот — басында кішкентай жасыл өсімдік бар.
// Өсімдік роботтың «миы»: оқушы көп үйреткен сайын өседі, 80%-дан кейін гүл ашады.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const WHITE = new THREE.MeshStandardMaterial({ color: 0xfbfcff, roughness: 0.45, metalness: 0.05 });
const GREYW = new THREE.MeshStandardMaterial({ color: 0xe3e7ef, roughness: 0.6 });
const VISOR = new THREE.MeshStandardMaterial({ color: 0x1b2233, roughness: 0.25, metalness: 0.3 });
const LEAF = new THREE.MeshStandardMaterial({ color: 0x5cd65c, roughness: 0.6 });
const LEAF2 = new THREE.MeshStandardMaterial({ color: 0x3fbf4a, roughness: 0.6 });
const STEM = new THREE.MeshStandardMaterial({ color: 0x48b84f, roughness: 0.7 });
const PETAL = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 });
const PINK = new THREE.MeshStandardMaterial({ color: 0xffa3b8, roughness: 0.7 });

export function makeRobot(accent = '#ff5a5f') {
  const acc = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x5cf2ff });
  const R = new THREE.Group();
  const rig = new THREE.Group(); R.add(rig); // секіру/тербелу үшін

  // аяқтар
  const legGeo = new THREE.CapsuleGeometry(0.075, 0.12, 4, 10);
  const legL = new THREE.Mesh(legGeo, GREYW); legL.position.set(-0.12, 0.13, 0);
  const legR = legL.clone(); legR.position.x = 0.12;
  rig.add(legL, legR);
  const footGeo = new THREE.SphereGeometry(0.09, 14, 10); footGeo.scale(1, 0.55, 1.3);
  const footL = new THREE.Mesh(footGeo, acc); footL.position.set(0, -0.1, 0.03); legL.add(footL);
  const footR = footL.clone(); legR.add(footR);

  // дене
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.16, 6, 18), WHITE);
  body.position.y = 0.47; body.scale.set(1, 1, 0.85); rig.add(body);
  const belly = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), acc);
  belly.position.set(0, 0.45, 0.213); rig.add(belly);
  // мойынорамал (түсі — оқушының түсі)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 26), acc);
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.69; rig.add(scarf);

  // қолдар
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.16, 4, 10); armGeo.translate(0, -0.12, 0);
  const armL = new THREE.Mesh(armGeo, WHITE); armL.position.set(-0.29, 0.6, 0); armL.rotation.z = -0.25;
  const armR = new THREE.Mesh(armGeo, WHITE); armR.position.set(0.29, 0.6, 0); armR.rotation.z = 0.25;
  rig.add(armL, armR);

  // бас
  const head = new THREE.Group(); head.position.y = 0.98; rig.add(head);
  const skull = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.5, 0.52, 5, 0.16), WHITE);
  head.add(skull);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.32, 0.06, 4, 0.1), VISOR);
  visor.position.set(0, -0.01, 0.25); head.add(visor);
  const eyeGeo = new THREE.CapsuleGeometry(0.035, 0.05, 4, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.11, 0.02, 0.29);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.11; head.add(eyeL, eyeR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 16, Math.PI), eyeMat);
  mouth.position.set(0, -0.08, 0.29); mouth.rotation.z = Math.PI; head.add(mouth);
  const cheekGeo = new THREE.CircleGeometry(0.035, 16);
  const chL = new THREE.Mesh(cheekGeo, PINK); chL.position.set(-0.2, -0.07, 0.285);
  const chR = chL.clone(); chR.position.x = 0.2; head.add(chL, chR);
  // құлақтар (оқушы түсі)
  const earGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 20); earGeo.rotateZ(Math.PI / 2);
  const earL = new THREE.Mesh(earGeo, acc); earL.position.set(-0.35, 0, 0);
  const earR = earL.clone(); earR.position.x = 0.35; head.add(earL, earR);

  // 🌱 өсімдік
  const sprout = new THREE.Group(); sprout.position.set(0, 0.24, 0); head.add(sprout);
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8); stemGeo.translate(0, 0.11, 0);
  const stem = new THREE.Mesh(stemGeo, STEM); sprout.add(stem);
  const leafGeo = new THREE.SphereGeometry(0.09, 16, 10); leafGeo.scale(1, 0.28, 0.55); leafGeo.translate(0.085, 0, 0);
  const leafL = new THREE.Mesh(leafGeo, LEAF); leafL.position.y = 0.2; leafL.rotation.z = 0.5; leafL.rotation.y = Math.PI;
  const leafR = new THREE.Mesh(leafGeo, LEAF2); leafR.position.y = 0.2; leafR.rotation.z = 0.5;
  sprout.add(leafL, leafR);
  // үшінші жапырақ пен гүл — білім көбейгенде пайда болады
  const leaf3 = new THREE.Mesh(leafGeo, LEAF); leaf3.position.y = 0.12; leaf3.rotation.set(0, Math.PI / 2, 0.35); sprout.add(leaf3);
  const flower = new THREE.Group(); flower.position.y = 0.24; sprout.add(flower);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), PETAL);
    const a = i / 6 * Math.PI * 2; p.position.set(Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045); p.scale.y = 0.5; flower.add(p);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8c42 }));
  center.position.y = 0.01; flower.add(center);

  // жарқырау (жаңа білім)
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0, depthWrite: false }));
  glow.position.y = 1.1; R.add(glow);

  R.traverse(o => { if (o.isMesh && o !== glow) { o.castShadow = true; } });
  R.userData = {
    rig, body, head, armL, armR, legL, legR, eyeL, eyeR, eyeMat, mouth, sprout, leaf3, flower, glow,
    brainShown: 0, brain: 0, glowV: 0, phase: Math.random() * 10, walk: 0, mood: 'ok', shake: 0
  };
  return R;
}

// Әр кадр сайын шақырылады
export function animateRobot(R, dt, t) {
  const u = R.userData, ph = t + u.phase;
  const w = u.walk; // 0..1

  // өсімдік біртіндеп өседі
  u.brainShown += (u.brain - u.brainShown) * Math.min(1, dt * 2);
  const g = 0.45 + u.brainShown / 100 * 1.15;
  u.sprout.scale.setScalar(g);
  u.sprout.rotation.z = Math.sin(ph * 2.2) * 0.12;
  u.leaf3.visible = u.brainShown > 45;
  u.flower.visible = u.brainShown > 80;
  u.flower.rotation.y = ph;

  // жүру
  const sw = Math.sin(ph * 9) * w;
  u.legL.rotation.x = sw * 0.6; u.legR.rotation.x = -sw * 0.6;
  u.rig.position.y = Math.abs(Math.sin(ph * 9)) * 0.05 * w;
  let aL = -sw * 0.6, aR = sw * 0.6, zL = -0.25, zR = 0.25;

  // көңіл күй
  let eyeSY = 1, eyeCol = 0x5cf2ff, headTilt = 0, headNod = 0;
  if (u.mood === 'happy') {
    zL = -2.4 + Math.sin(ph * 12) * 0.25; zR = 2.4 - Math.sin(ph * 12) * 0.25; aL = aR = 0;
    eyeSY = 0.35; u.rig.position.y += Math.abs(Math.sin(ph * 7)) * 0.12;
  } else if (u.mood === 'sad') {
    eyeCol = 0xff6b6b; headNod = 0.3; zL = -0.1; zR = 0.1;
  } else if (u.mood === 'think') {
    headTilt = Math.sin(ph * 2) * 0.25; zR = 1.2; aR = -0.6; eyeCol = 0xffd23f;
  }
  u.armL.rotation.set(aL, 0, zL); u.armR.rotation.set(aR, 0, zR);
  u.head.rotation.z = headTilt; u.head.rotation.x = headNod;
  const blink = (Math.sin(ph * 1.3) > 0.985) ? 0.15 : 1;
  u.eyeL.scale.y = u.eyeR.scale.y = eyeSY * blink;
  u.eyeMat.color.setHex(eyeCol);
  u.mouth.rotation.z = u.mood === 'sad' ? 0 : Math.PI;
  u.mouth.position.y = u.mood === 'sad' ? -0.11 : -0.08;

  if (u.shake > 0) { u.rig.position.x = Math.sin(t * 60) * 0.05 * u.shake; u.shake = Math.max(0, u.shake - dt * 1.2); }
  else u.rig.position.x = 0;

  u.glowV = Math.max(0, u.glowV - dt * 0.8);
  u.glow.material.opacity = u.glowV * 0.45;
  u.glow.scale.setScalar(1 + (1 - u.glowV) * 0.6);
}

// Мәтінді 3D-жазуға (sprite) айналдыру
export function textSprite(text, opts = {}) {
  const font = opts.font || '700 44px system-ui, sans-serif';
  const pad = opts.pad ?? 18;
  const c = document.createElement('canvas'); const x = c.getContext('2d');
  x.font = font;
  const maxW = opts.maxW || 900;
  const lines = wrap(x, String(text), maxW).slice(0, opts.maxLines || 3);
  const lh = parseInt(font.match(/(\d+)px/)[1]) * 1.25;
  const w = Math.max(...lines.map(l => x.measureText(l).width)) + pad * 2;
  const h = lines.length * lh + pad * 1.4 + (opts.tail ? 18 : 0);
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  x.font = font;
  x.fillStyle = opts.bg || 'rgba(27,34,51,.85)';
  roundRect(x, 0, 0, w, h - (opts.tail ? 18 : 0), opts.radius ?? 24); x.fill();
  if (opts.tail) { x.beginPath(); x.moveTo(w / 2 - 16, h - 19); x.lineTo(w / 2 + 16, h - 19); x.lineTo(w / 2, h); x.fill(); }
  x.fillStyle = opts.color || '#fff'; x.textAlign = 'center'; x.textBaseline = 'top';
  lines.forEach((l, i) => x.fillText(l, w / 2, pad * 0.7 + i * lh));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: opts.depthTest ?? true, transparent: true }));
  const s = (opts.scale || 0.006);
  sp.scale.set(c.width * s, c.height * s, 1);
  sp.center.set(0.5, 0);
  return sp;
}
function wrap(x, text, maxW) {
  const out = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (x.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line); return out;
}
function roundRect(x, a, b, w, h, r) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
export function disposeSprite(sp) { if (!sp) return; sp.material.map.dispose(); sp.material.dispose(); sp.removeFromParent(); }
