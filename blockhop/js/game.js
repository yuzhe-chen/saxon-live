/* Block Hop: a 12-level 3D obby. three.js (MIT) vendored in three.module.min.js. */
import * as THREE from './three.module.min.js';

const $ = (id) => document.getElementById(id);
const KEY = 'blockhop.v1';
const COL = { sky: 0x8fd3ff, line: 0x14213d, grass: 0x5ccf6b, dirt: 0x3f9a59, move: 0xffb13b, moveSide: 0xd98a1c, crumble: 0xff6b8a, crumbleSide: 0xd94b6c,
  check: 0x4aa3ff, checkSide: 0x2f7fd0, goal: 0xffd23f, goalSide: 0xe0ad1a, bounce: 0xb06bff, bounceSide: 0x8448d6, bar: 0xe5484d, player: 0xff7a3d, white: 0xffffff, cloud: 0xffffff };

/* ---------- levels ----------
   items: [type, x, topY, z, w, d, ...]  s start, p platform, m mover (axis, amp, speed, phase), d crumbling, c checkpoint,
   g goal, b bounce pad, r sweeper bar on a platform top (x, y, z, length, speed) */
const LEVELS = [
  { name: 'First Steps', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0, -5, 3, 3], ['p', 0, 0, -9.5, 3, 3], ['p', 0, 0.5, -14, 3, 3], ['p', 0, 1, -18.5, 3, 3], ['g', 0, 1, -23.5, 4, 4]] },
  { name: 'Staircase', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0.9, -4.5, 2.5, 2.5], ['p', 2.5, 1.8, -8, 2.5, 2.5], ['p', 4.5, 2.7, -11.5, 2.5, 2.5], ['p', 2.5, 3.6, -15, 2.5, 2.5], ['p', 0, 4.5, -18.5, 2.5, 2.5], ['g', 0, 4.5, -23, 4, 4]] },
  { name: 'Zigzag', items: [['s', 0, 0, 0, 4, 4], ['p', -2, 0, -4.5, 1.6, 1.6], ['p', 2, 0, -7.5, 1.6, 1.6], ['p', -2, 0.5, -10.5, 1.6, 1.6], ['p', 2, 1, -13.5, 1.6, 1.6], ['p', -1, 1, -17, 1.6, 1.6], ['p', 2.5, 1.5, -19.5, 1.6, 1.6], ['g', 0, 1.5, -24, 4, 4]] },
  { name: 'Halfway Flag', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0, -4, 1.2, 1.2], ['p', 1.5, 0.4, -7, 1.2, 1.2], ['p', 0, 0.8, -10, 1.2, 1.2], ['c', 0, 0.8, -14, 3, 3], ['p', -2, 1.2, -18, 1.2, 1.2], ['p', 0, 1.6, -21, 1, 1], ['p', 2, 2, -24, 1, 1], ['p', 0, 2, -27.5, 1, 1], ['g', 0, 2, -31.5, 4, 4]] },
  { name: 'Slide', items: [['s', 0, 0, 0, 4, 4], ['m', 0, 0, -5.5, 2.5, 2.5, 'x', 3, 1.2, 0], ['p', 0, 0, -10.5, 2.5, 2.5], ['m', 0, 0.5, -15, 2.5, 2.5, 'x', 3.5, 1.5, 1.5], ['m', 0, 0.5, -19.5, 2.5, 2.5, 'x', 3.5, 1.5, 0], ['g', 0, 0.5, -24.5, 4, 4]] },
  { name: 'Crumble Path', items: [['s', 0, 0, 0, 4, 4], ['d', 0, 0, -4.5, 2, 2], ['d', 0, 0, -8, 2, 2], ['d', 2, 0.5, -11.5, 2, 2], ['c', 2, 0.5, -15.5, 3, 3], ['d', 0, 0.5, -19.5, 1.6, 1.6], ['d', -2, 0.9, -22.5, 1.6, 1.6], ['d', 0, 1.3, -25.5, 1.6, 1.6], ['g', 0, 1.3, -30, 4, 4]] },
  { name: 'Lift Off', items: [['s', 0, 0, 0, 4, 4], ['m', 0, 1.5, -5.5, 2.5, 2.5, 'y', 1.5, 0.9, 0], ['p', 0, 4, -10, 2.5, 2.5], ['m', 0, 5.5, -14.5, 2.5, 2.5, 'y', 1.5, 1, 1], ['c', 0, 7, -19, 3, 3], ['m', 3, 7, -23, 2, 2, 'x', 2, 1.3, 0], ['m', 0, 8.5, -27, 2.5, 2.5, 'y', 1.5, 1, 0], ['g', 0, 10, -31.5, 4, 4]] },
  { name: 'Spring Board', items: [['s', 0, 0, 0, 4, 4], ['b', 0, 0, -4.5, 2, 2], ['p', 0, 5, -8.5, 3, 3], ['p', 0, 5, -12.5, 1.5, 1.5], ['b', 0, 5, -16, 2, 2], ['c', 0, 10, -20, 3, 3], ['b', -3, 9, -24, 2, 2], ['p', 0, 13, -27, 2, 2], ['g', 0, 13, -31.5, 4, 4]] },
  { name: 'Sweepers', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0, -6, 6, 6], ['r', 0, 0, -6, 5.6, 1.6], ['p', 0, 0, -11, 1.5, 1.5], ['c', 0, 0, -14.5, 3, 3], ['p', 0, 0.5, -20.5, 6, 6], ['r', 0, 0.5, -20.5, 5.6, -2.1], ['p', 0, 1, -26, 1.5, 1.5], ['g', 0, 1, -30, 4, 4]] },
  { name: 'Mix Up', items: [['s', 0, 0, 0, 4, 4], ['m', 0, 0, -5.5, 2, 2, 'x', 3, 1.4, 0], ['d', 0, 0.5, -9.5, 1.8, 1.8], ['d', 2.5, 1, -12.5, 1.8, 1.8], ['c', 2.5, 1, -16.5, 3, 3], ['b', 0, 1, -20, 1.8, 1.8], ['m', 0, 5, -24, 2.2, 2.2, 'z', 1.5, 1.2, 0], ['p', 0, 5, -29, 6, 6], ['r', 0, 5, -29, 5.6, 2.3], ['g', 0, 5, -35, 4, 4]] },
  { name: 'Sky Beams', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0, -5, 0.8, 5], ['p', 1.5, 0.3, -10.5, 2.8, 0.8], ['p', 3, 0.3, -14.5, 0.8, 5], ['c', 3, 0.6, -19.5, 2.5, 2.5], ['m', 3, 0.6, -24.5, 0.8, 4, 'x', 2.5, 1.2, 0], ['p', 0, 1, -29.5, 0.7, 4], ['d', 0, 1.4, -33.5, 1.4, 1.4], ['g', 0, 1.4, -38, 4, 4]] },
  { name: 'Summit', items: [['s', 0, 0, 0, 4, 4], ['p', 0, 0.8, -4.5, 1.5, 1.5], ['m', 0, 1.2, -8.5, 2, 2, 'x', 3, 1.6, 0], ['d', 0, 1.6, -12.5, 1.6, 1.6], ['c', 0, 1.6, -16, 3, 3], ['b', 0, 1.6, -19.5, 1.8, 1.8], ['p', 0, 6.5, -23.5, 6, 6], ['r', 0, 6.5, -23.5, 5.6, 2.4], ['p', 3, 6.5, -28.5, 1.2, 1.2], ['c', 3, 6.5, -32, 3, 3], ['m', 3, 8, -36.5, 2, 2, 'y', 1.5, 1.1, 0], ['d', 0, 9.5, -40.5, 1.5, 1.5], ['m', 0, 9.5, -44.5, 0.9, 3.5, 'x', 2.5, 1.5, 0], ['p', 0, 9.5, -49, 0.8, 4], ['g', 0, 9.5, -54, 4, 4]] }
];

/* ---------- save ---------- */
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
S.best = S.best || {}; S.unlocked = S.unlocked || 1;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const fmt = (t) => t == null ? '-' : (t >= 60 ? Math.floor(t / 60) + ':' + String((t % 60).toFixed(2)).padStart(5, '0') : t.toFixed(2));

/* ---------- three setup ---------- */
const view = $('view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
view.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(COL.sky);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8fb0, 1.4));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 10, 4); scene.add(sun);
const edgeMat = new THREE.LineBasicMaterial({ color: COL.line });
const mats = {};
const mat = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c, transparent: true }));
const boxGeo = new THREE.BoxGeometry(1, 1, 1), boxEdges = new THREE.EdgesGeometry(boxGeo);

function block(w, h, d, top, side) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(boxGeo, mat(side)); body.scale.set(w, h, d); body.position.y = -h / 2; g.add(body);
  const cap = new THREE.Mesh(boxGeo, mat(top)); const ch = Math.min(0.28, h * 0.3); cap.scale.set(w + 0.06, ch, d + 0.06); cap.position.y = -ch / 2 + 0.01; g.add(cap);
  const e1 = new THREE.LineSegments(boxEdges, edgeMat); e1.scale.copy(body.scale); e1.position.copy(body.position); g.add(e1);
  const e2 = new THREE.LineSegments(boxEdges, edgeMat); e2.scale.copy(cap.scale); e2.position.copy(cap.position); g.add(e2);
  return g;
}

/* clouds: chunky white box clusters far away */
const clouds = new THREE.Group(); scene.add(clouds); const cloudMat = new THREE.MeshBasicMaterial({ color: COL.cloud });
for (let i = 0; i < 14; i++) {
  const c = new THREE.Group(), n = 3 + (i % 3);
  for (let j = 0; j < n; j++) { const m = new THREE.Mesh(boxGeo, cloudMat); const s = 3 + ((i * 7 + j * 3) % 4); m.scale.set(s * 1.6, s * 0.8, s); m.position.set(j * 3.2 - n * 1.6, (j % 2) * 1.2, (j % 3) * 1.4); c.add(m); }
  const a = i / 14 * Math.PI * 2; c.position.set(Math.cos(a) * 90, -12 + (i % 4) * 9, Math.sin(a) * 90 - 25); clouds.add(c);
}

/* player */
const player = new THREE.Group(); scene.add(player);
const pm = (w, h, d, c, x, y, z) => { const g = new THREE.Group(); const m = new THREE.Mesh(boxGeo, mat(c)); m.scale.set(w, h, d); g.add(m); const e = new THREE.LineSegments(boxEdges, edgeMat); e.scale.set(w, h, d); g.add(e); g.position.set(x, y, z); player.add(g); return g; };
const body = pm(0.62, 0.5, 0.5, COL.player, 0, 0.45, 0);
const head = pm(0.56, 0.4, 0.48, COL.player, 0, 0.9, 0);
pm(0.12, 0.14, 0.04, COL.white, -0.13, 0.94, -0.25); pm(0.12, 0.14, 0.04, COL.white, 0.13, 0.94, -0.25);
pm(0.06, 0.08, 0.03, COL.line, -0.13, 0.92, -0.27); pm(0.06, 0.08, 0.03, COL.line, 0.13, 0.92, -0.27);
const footL = pm(0.22, 0.18, 0.3, COL.line, -0.16, 0.09, 0), footR = pm(0.22, 0.18, 0.3, COL.line, 0.16, 0.09, 0);
const antenna = pm(0.06, 0.25, 0.06, COL.line, 0, 1.2, 0); pm(0.16, 0.16, 0.16, COL.goal, 0, 1.36, 0);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; scene.add(shadow);

/* ---------- level state ---------- */
let L = 0, world = null, solids = [], bars = [], checkpoint = null, time = 0, running = false, finished = false;
const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), ground: null, coyote: 0, buffer: 0, face: 0 };
const HW = 0.3, HT = 1.1;
let yaw = 0, camPos = new THREE.Vector3();

let buildId = 0;
function buildLevel(i) {
  buildId++; hidePanel();
  if (world) scene.remove(world);
  world = new THREE.Group(); scene.add(world); solids = []; bars = [];
  L = i; const lv = LEVELS[i];
  lv.items.forEach((it) => {
    const [t, x, y, z] = it;
    if (t === 'r') {
      const len = it[4], g = new THREE.Group(); g.position.set(x, y, z);
      const post = block(0.5, 0.9, 0.5, COL.line, COL.bar); post.position.y = 0.9; g.add(post);
      const arm = new THREE.Group(); arm.position.y = 0.55;
      const bm = new THREE.Mesh(boxGeo, mat(COL.bar)); bm.scale.set(len, 0.3, 0.3); arm.add(bm);
      const be = new THREE.LineSegments(boxEdges, edgeMat); be.scale.copy(bm.scale); arm.add(be);
      g.add(arm); world.add(g);
      bars.push({ arm, x, y, z, len, spd: it[5], ang: 0 });
      solids.push({ x, y: y + 0.9, z, w: 0.5, h: 0.9, d: 0.5, type: 'post', mesh: null });
      return;
    }
    const w = it[4], d = it[5];
    const h = t === 'b' ? 0.5 : (t === 's' || t === 'g' || t === 'c') ? 1.2 : 0.8;
    const look = { p: [COL.grass, COL.dirt], s: [COL.grass, COL.dirt], m: [COL.move, COL.moveSide], d: [COL.crumble, COL.crumbleSide], c: [COL.check, COL.checkSide], g: [COL.goal, COL.goalSide], b: [COL.bounce, COL.bounceSide] }[t];
    const mesh = block(w, h, d, look[0], look[1]);
    // the crumbling blocks need their own materials to fade
    if (t === 'd') mesh.traverse((o) => { if (o.material && o.isMesh) o.material = o.material.clone(); });
    mesh.position.set(x, y, z); world.add(mesh);
    const s = { x, y, z, w, h, d, type: t, mesh, bx: x, by: y, bz: z, ax: it[6], amp: it[7], spd: it[8], ph: it[9] || 0, dx: 0, dy: 0, dz: 0, timer: -1, gone: 0, solid: true };
    solids.push(s);
    if (t === 'c' || t === 'g') {
      const pole = block(0.15, 2.2, 0.15, COL.line, COL.line); pole.position.set(x - w / 2 + 0.4, y + 2.2, z - d / 2 + 0.4); world.add(pole);
      const flag = new THREE.Group(); const fm = new THREE.Mesh(boxGeo, mat(t === 'g' ? COL.bar : COL.white)); fm.scale.set(0.9, 0.55, 0.06); flag.add(fm);
      const fe = new THREE.LineSegments(boxEdges, edgeMat); fe.scale.copy(fm.scale); flag.add(fe);
      flag.position.set(x - w / 2 + 0.4 + 0.5, y + 1.85, z - d / 2 + 0.4); world.add(flag); s.flag = flag;
    }
    if (t === 'b') { const pad = block(w * 0.6, 0.15, d * 0.6, COL.white, COL.bounce); pad.position.set(x, y + 0.15, z); world.add(pad); s.pad = pad; }
  });
  const st = solids.find((s) => s.type === 's');
  checkpoint = { x: st.x, y: st.y, z: st.z };
  respawn(); time = 0; finished = false; running = false;
  $('lvl').textContent = 'Level ' + (i + 1) + ': ' + lv.name;
  $('best').textContent = 'Best ' + fmt(S.best[i]);
  $('time').textContent = '0.00';
  S.last = i; store();
}
function respawn() {
  P.pos.set(checkpoint.x, checkpoint.y + 0.05, checkpoint.z); P.vel.set(0, 0, 0); P.ground = null;
  yaw = 0; snapCam = true;
  solids.forEach((s) => { if (s.type === 'd') { s.timer = -1; s.gone = 0; s.solid = true; setFade(s, 1); } });
}
function setFade(s, a) { s.mesh.traverse((o) => { if (o.isMesh) o.material.opacity = a; }); s.mesh.visible = a > 0.02; }

/* ---------- input ---------- */
const keys = {};
let stick = { x: 0, y: 0 }, jumpHeld = false;
const isGameKey = (k) => /^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Space|KeyQ|KeyE)$/.test(k);
document.addEventListener('keydown', (e) => {
  if (!$('overlay').hidden) { if (e.code === 'Escape') hidePanel(); if (e.code === 'KeyR' && finished) buildLevel(L), hidePanel(); return; }
  if (isGameKey(e.code)) e.preventDefault();
  if (e.code === 'Space' && !keys.Space) P.buffer = 0.15;
  keys[e.code] = true;
  if (e.code === 'KeyR') respawn();
  if (e.code === 'Escape') openLevels();
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// camera drag (mouse anywhere on the scene, touch anywhere but the controls)
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX }; });
window.addEventListener('pointermove', (e) => { if (drag && drag.id === e.pointerId) { yaw -= (e.clientX - drag.x) * 0.008; drag.x = e.clientX; } });
window.addEventListener('pointerup', (e) => { if (drag && drag.id === e.pointerId) drag = null; });

// touch stick and jump
const stickEl = $('stick'), knob = $('knob');
let stickId = null;
stickEl.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); e.stopPropagation(); });
stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
const endStick = (e) => { if (e.pointerId === stickId) { stickId = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);
function moveStick(e) {
  const r = stickEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - 10;
  let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > max) { dx *= max / l; dy *= max / l; }
  stick.x = dx / max; stick.y = dy / max; knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
const jb = $('jump');
jb.addEventListener('pointerdown', (e) => { e.stopPropagation(); jumpHeld = true; P.buffer = 0.15; });
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => jb.addEventListener(n, () => { jumpHeld = false; }));
window.addEventListener('touchstart', () => document.body.classList.add('touch'), { passive: true, once: true });
if (window.matchMedia && matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

/* ---------- physics ---------- */
const G = 26, JUMP = 9.4, SPEED = 6, BOUNCE = 17.5;
function overlaps(px, py, pz, s) {
  if (!s.solid) return false;
  return px + HW > s.x - s.w / 2 && px - HW < s.x + s.w / 2 && pz + HW > s.z - s.d / 2 && pz - HW < s.z + s.d / 2 && py + HT > s.y - s.h && py < s.y;
}
function step(dt, now) {
  // platforms
  solids.forEach((s) => {
    if (s.type === 'm') {
      const o = Math.sin(now * s.spd + s.ph) * s.amp;
      const nx = s.bx + (s.ax === 'x' ? o : 0), ny = s.by + (s.ax === 'y' ? o : 0), nz = s.bz + (s.ax === 'z' ? o : 0);
      s.dx = nx - s.x; s.dy = ny - s.y; s.dz = nz - s.z; s.x = nx; s.y = ny; s.z = nz; s.mesh.position.set(nx, ny, nz);
    }
    if (s.type === 'd') {
      if (s.timer >= 0) {
        s.timer += dt;
        if (s.timer < 0.55) { s.mesh.position.x = s.x + Math.sin(s.timer * 70) * 0.05; }
        else if (s.timer < 0.9) { s.solid = false; setFade(s, 1 - (s.timer - 0.55) / 0.35); s.mesh.position.y = s.y - (s.timer - 0.55) * 2; }
        else if (s.timer < 3.2) { setFade(s, 0); }
        else { s.timer = -1; s.solid = true; s.mesh.position.set(s.x, s.y, s.z); setFade(s, 1); }
      }
    }
  });
  bars.forEach((b) => { b.ang += b.spd * dt; b.arm.rotation.y = b.ang; });

  // ride the platform we stood on
  if (P.ground && P.ground.type === 'm') { P.pos.x += P.ground.dx; P.pos.y += P.ground.dy; P.pos.z += P.ground.dz; }

  // wish direction relative to camera
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
  if (keys.KeyQ) yaw += dt * 2.2; if (keys.KeyE) yaw -= dt * 2.2;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const wx = ix * cs + iz * sn, wz = -ix * sn + iz * cs;
  if (il > 0.1) { running = running || !finished; hideHint(); P.face = Math.atan2(-wx, -wz); }
  const accel = P.ground ? 40 : 14;
  P.vel.x += (wx * SPEED - P.vel.x) * Math.min(1, accel * dt);
  P.vel.z += (wz * SPEED - P.vel.z) * Math.min(1, accel * dt);

  // jump
  P.coyote = P.ground ? 0.1 : P.coyote - dt; P.buffer -= dt;
  if (P.buffer > 0 && P.coyote > 0) { P.vel.y = JUMP; P.ground = null; P.coyote = 0; P.buffer = 0; running = running || !finished; hideHint(); }
  const holding = keys.Space || jumpHeld;
  P.vel.y -= G * dt * (P.vel.y > 0 && !holding ? 1.9 : 1);
  if (P.vel.y < -24) P.vel.y = -24;

  // move and collide one axis at a time
  P.pos.x += P.vel.x * dt;
  for (const s of solids) if (overlaps(P.pos.x, P.pos.y, P.pos.z, s)) { P.pos.x = P.vel.x > 0 ? s.x - s.w / 2 - HW - 1e-4 : s.x + s.w / 2 + HW + 1e-4; P.vel.x = 0; }
  P.pos.z += P.vel.z * dt;
  for (const s of solids) if (overlaps(P.pos.x, P.pos.y, P.pos.z, s)) { P.pos.z = P.vel.z > 0 ? s.z - s.d / 2 - HW - 1e-4 : s.z + s.d / 2 + HW + 1e-4; P.vel.z = 0; }
  P.pos.y += P.vel.y * dt;
  P.ground = null;
  for (const s of solids) if (overlaps(P.pos.x, P.pos.y, P.pos.z, s)) {
    if (P.vel.y <= 0 && P.pos.y > s.y - 0.5) { P.pos.y = s.y; P.vel.y = 0; P.ground = s; land(s); }
    else if (P.vel.y > 0) { P.pos.y = s.y - s.h - HT - 1e-4; P.vel.y = 0; }
  }
  // standing check for moving platforms that rose into us
  if (!P.ground) for (const s of solids) if (s.solid && Math.abs(P.pos.y - s.y) < 0.06 && P.vel.y <= 0 && P.pos.x + HW > s.x - s.w / 2 && P.pos.x - HW < s.x + s.w / 2 && P.pos.z + HW > s.z - s.d / 2 && P.pos.z - HW < s.z + s.d / 2) { P.pos.y = s.y; P.ground = s; }

  // sweeper bars knock you away
  for (const b of bars) {
    const by = b.y + 0.55; if (P.pos.y > by + 0.2 || P.pos.y + HT < by - 0.2) continue;
    const dx = Math.cos(b.ang), dz = -Math.sin(b.ang), rx = P.pos.x - b.x, rz = P.pos.z - b.z;
    const along = rx * dx + rz * dz; if (Math.abs(along) > b.len / 2) continue;
    const perp = -rx * dz + rz * dx;
    if (Math.abs(perp) < 0.15 + HW) {
      const side = Math.sign(along) * Math.sign(b.spd) || 1;
      const tx = -dz * side, tz = dx * side; // tangential push in the bar's direction of travel
      P.vel.x = -tx * 11; P.vel.z = tz * 11; P.vel.y = 7; P.ground = null;
      P.pos.x += -tx * 0.3; P.pos.z += tz * 0.3;
    }
  }

  if (P.pos.y < -18 + Math.min(...solids.map((s) => s.by ?? s.y))) respawn();
}
function land(s) {
  if (s.type === 'b') { P.vel.y = BOUNCE; P.ground = null; s.pad.scale.y = 0.4; }
  if (s.type === 'd' && s.timer < 0) s.timer = 0;
  if (s.type === 'c' && (checkpoint.x !== s.x || checkpoint.z !== s.z)) { checkpoint = { x: s.x, y: s.y, z: s.z }; s.flag.children[0].material = mat(COL.goal); toast('Checkpoint'); }
  if (s.type === 'g' && !finished) finish();
}

/* ---------- flow ---------- */
function finish() {
  finished = true; running = false;
  const prev = S.best[L], nb = prev == null || time < prev;
  if (nb) S.best[L] = +time.toFixed(2);
  S.unlocked = Math.max(S.unlocked, Math.min(LEVELS.length, L + 2)); store();
  $('best').textContent = 'Best ' + fmt(S.best[L]);
  const token = buildId;
  setTimeout(() => {
    if (token !== buildId) return;
    const last = L === LEVELS.length - 1;
    showPanel('<h2>' + (last ? 'Summit reached' : 'Level ' + (L + 1) + ' clear') + '</h2><div class="big">' + fmt(time) + '</div><p>' +
      (nb && prev != null ? 'New best, ' + (prev - time).toFixed(2) + ' faster.' : nb ? 'First clear.' : 'Best ' + fmt(prev) + '.') +
      (last ? ' All twelve levels done. Total of best times ' + fmt(Object.values(S.best).reduce((a, b) => a + b, 0)) + '.' : '') + '</p>' +
      '<div class="row"><button class="ghost" id="retry">Retry</button>' + (last ? '<button class="primary" id="lv">Levels</button>' : '<button class="primary" id="next">Next level</button>') + '</div>');
    $('retry').onclick = () => { hidePanel(); buildLevel(L); };
    if ($('next')) $('next').onclick = () => { hidePanel(); buildLevel(L + 1); };
    if ($('lv')) $('lv').onclick = openLevels;
  }, 500);
}
function openLevels() {
  let h = '<h2>Levels</h2><p>Reach the yellow flag. Blue flags are checkpoints. R restarts from the last one.</p><div class="grid">';
  LEVELS.forEach((lv, i) => { const b = S.best[i]; h += '<button class="lv' + (b != null ? ' done' : '') + '" data-i="' + i + '"' + (i < S.unlocked ? '' : ' disabled') + '><b>' + (i + 1) + '</b><span>' + (b != null ? fmt(b) : i < S.unlocked ? 'Open' : 'Locked') + '</span></button>'; });
  h += '</div><div class="row"><button class="ghost" id="close">Back to level ' + (L + 1) + '</button></div>';
  showPanel(h);
  document.querySelectorAll('.lv').forEach((b) => { b.onclick = () => { hidePanel(); buildLevel(+b.dataset.i); }; });
  $('close').onclick = hidePanel;
}
let paused = false;
function showPanel(h) { $('panel').innerHTML = h; $('overlay').hidden = false; paused = true; for (const k in keys) keys[k] = false; }
function hidePanel() { $('overlay').hidden = true; paused = false; }
$('menuBtn').addEventListener('click', openLevels);
let hintShown = true;
function hideHint() { if (hintShown) { hintShown = false; $('hint').classList.add('off'); } }
let toastT = 0;
function toast(t) { const h = $('hint'); h.textContent = t; h.classList.remove('off'); h.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => h.classList.add('off'), 1200); }

/* ---------- render loop ---------- */
let snapCam = true, last = performance.now(), acc = 0, clock = 0;
function resize() {
  const w = view.clientWidth || innerWidth, h = view.clientHeight || innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 72 : 58; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!paused) {
    acc += dt;
    while (acc >= 1 / 120) { clock += 1 / 120; step(1 / 120, clock); acc -= 1 / 120; }
    if (running && !finished) { time += dt; $('time').textContent = fmt(time); }
  }
  // player pose
  player.position.copy(P.pos);
  let dr = P.face - player.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); player.rotation.y += dr * Math.min(1, dt * 14);
  const sp = Math.hypot(P.vel.x, P.vel.z), ph = now / 1000 * 14;
  const walk = P.ground ? Math.min(1, sp / SPEED) : 0;
  footL.position.z = Math.sin(ph) * 0.18 * walk; footR.position.z = -Math.sin(ph) * 0.18 * walk;
  footL.position.y = footR.position.y = 0.09 + (P.ground ? 0 : 0.08);
  const sq = P.ground ? 1 - Math.abs(Math.sin(ph)) * 0.05 * walk : (P.vel.y > 0 ? 1.08 : 0.95);
  body.scale.y = sq; head.position.y = 0.9 * sq + (P.ground ? 0 : 0.03); antenna.rotation.z = -P.vel.x * 0.03;
  solids.forEach((s) => { if (s.pad) { s.pad.scale.y += (1 - s.pad.scale.y) * Math.min(1, dt * 8); } if (s.flag) s.flag.rotation.y = Math.sin(now / 400 + s.x) * 0.25; });
  // blob shadow on the highest surface below
  let sy = -999; for (const s of solids) if (s.solid && s.y <= P.pos.y + 0.01 && Math.abs(P.pos.x - s.x) < s.w / 2 && Math.abs(P.pos.z - s.z) < s.d / 2 && s.y > sy) sy = s.y;
  shadow.visible = sy > -999; shadow.position.set(P.pos.x, sy + 0.02, P.pos.z); const hgt = P.pos.y - sy; shadow.scale.setScalar(Math.max(0.4, 1 - hgt * 0.08));
  // camera behind and above
  const portrait = camera.aspect < 1, dist = portrait ? 8.5 : 7, up = portrait ? 4.6 : 4;
  const target = new THREE.Vector3(P.pos.x + Math.sin(yaw) * dist, P.pos.y + up, P.pos.z + Math.cos(yaw) * dist);
  if (snapCam) { camPos.copy(target); snapCam = false; } else camPos.lerp(target, Math.min(1, dt * 6));
  camera.position.copy(camPos); camera.lookAt(P.pos.x - Math.sin(yaw) * 2, P.pos.y + 0.6, P.pos.z - Math.cos(yaw) * 2);
  clouds.rotation.y += dt * 0.004;
  renderer.render(scene, camera);
}

/* ---------- start ---------- */
resize();
buildLevel(Math.min(S.last || 0, S.unlocked - 1));
$('loading').hidden = true;
requestAnimationFrame(frame);
window.__bh = { P, get level() { return L; }, get finished() { return finished; }, get time() { return time; }, keys, stick, buildLevel, hidePanel, LEVELS, S, solids: () => solids };
