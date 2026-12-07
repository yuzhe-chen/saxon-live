(function () {
'use strict';
var C = { sky: '#6fb7e8', wall: '#8a8fa3', wallDark: '#6a6f85', ground: '#d9b26a', groundDark: '#b48a46', ink: '#ffffff', dark: '#1c1a2b', muted: '#c9cbe0', hero: '#2f6fe0', accent: '#ffcf3a', foe: '#d6453d', brute: '#7a4bc4', squire: '#3aa365', steel: '#d7dbe6', steelDark: '#9aa0b5', hp: '#46d06a', panel: '#2a2840' };
var FD = '"Arial Black","Arial Bold",Gadget,sans-serif', FT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var SAVE = 'knightclash.v1', AW = 960, AH = 540, GROUND = 450;
var cv = document.getElementById('c'), ctx = cv.getContext('2d');
var W, H, dpr, sc, ox, oy, portrait = false, touchUI = false, ctrl = [];
var save; try { save = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { save = {}; }
save.bestWave = save.bestWave || 0; save.defeated = save.defeated || 0;
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }

var UPG = [
  { id: 'hp', name: 'Thick Armour', desc: '+25 max health, heal 25' },
  { id: 'dmg', name: 'Sharper Blade', desc: '+25% damage' },
  { id: 'spd', name: 'Quick Hands', desc: 'Attacks 15% faster' },
  { id: 'heal', name: 'Hearty Meal', desc: 'Heal to full' },
  { id: 'roll', name: 'Light Boots', desc: 'Longer, faster dodge' },
  { id: 'block', name: 'Oak Shield', desc: 'Block stops 95% damage' },
  { id: 'leech', name: 'Second Wind', desc: 'Heal 2 per hit landed' },
  { id: 'move', name: 'Fleet Foot', desc: 'Move 15% faster' }
];
var TYPES = {
  squire: { hp: 30, dmg: 7, speed: 120, wind: 0.5, reach: 70, size: 0.9, col: C.squire, blocks: 0 },
  knight: { hp: 55, dmg: 10, speed: 100, wind: 0.45, reach: 78, size: 1, col: C.foe, blocks: 0.35 },
  brute: { hp: 110, dmg: 18, speed: 70, wind: 0.75, reach: 92, size: 1.3, col: C.brute, blocks: 0.1 },
  champ: { hp: 260, dmg: 16, speed: 115, wind: 0.42, reach: 90, size: 1.35, col: C.dark, blocks: 0.45 }
};

var scene = 'title', hero, foes = [], wave = 0, queue = [], fx = [], stats, offers, keys = {}, pressed = {}, shake = 0, msg = null, buttons = [], selOffer = 0, time = 0;
function newHero() { return { x: 300, y: GROUND, vy: 0, face: 1, hp: 100, max: 100, st: 'idle', t: 0, combo: 0, buffered: false, inv: 0, flash: 0, dmg: 12, aspd: 1, roll: 1, blockK: 0.8, leech: 0, mv: 1, blockT: 0, walk: 0 }; }
function startRun() { hero = newHero(); foes = []; fx = []; wave = 0; stats = { defeated: 0 }; nextWave(); scene = 'play'; }
function nextWave() {
  wave++; queue = []; var n = 1 + wave;
  for (var i = 0; i < n; i++) { var t = 'squire'; var r = (i * 7 + wave * 3) % 10; if (wave >= 2 && r < 5) t = 'knight'; if (wave >= 4 && r < 2) t = 'brute'; queue.push(t); }
  if (wave % 5 === 0) queue.push('champ');
  msg = { s: 'Wave ' + wave, t: 0 };
}
function spawn(type) {
  var T = TYPES[type], side = Math.random() < 0.5 ? -1 : 1, k = 1 + (wave - 1) * 0.08;
  foes.push({ type: type, T: T, x: side < 0 ? -60 : AW + 60, y: GROUND, face: -side, hp: Math.round(T.hp * k), max: Math.round(T.hp * k), dmg: Math.round(T.dmg * (1 + (wave - 1) * 0.05)), st: 'walk', t: 0, cd: 0.8 + Math.random(), flash: 0, kb: 0, walk: 0, think: 0 });
}
function apply(id) {
  var h = hero;
  if (id === 'hp') { h.max += 25; h.hp = Math.min(h.max, h.hp + 25); } if (id === 'dmg') h.dmg *= 1.25; if (id === 'spd') h.aspd *= 1.15;
  if (id === 'heal') h.hp = h.max; if (id === 'roll') h.roll *= 1.25; if (id === 'block') h.blockK = 0.95; if (id === 'leech') h.leech += 2; if (id === 'move') h.mv *= 1.15;
}
function waveDone() {
  if (wave > save.bestWave) save.bestWave = wave; store();
  var pool = UPG.slice(); if (hero.blockK >= 0.95) pool = pool.filter(function (u) { return u.id !== 'block'; });
  offers = []; while (offers.length < 3) { var u = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; offers.push(u); }
  selOffer = 0; scene = 'upgrade';
}

// ---------- combat ----------
function heroAttack() {
  var h = hero; if (scene !== 'play') return;
  if (h.st === 'attack') { if (h.t > 0.12 / h.aspd && h.combo < 3) h.buffered = true; return; }
  if (h.st === 'idle' || h.st === 'block') { h.st = 'attack'; h.t = 0; h.combo = 1; h.hitDone = false; }
}
function heroDodge() { var h = hero; if (scene !== 'play') return; if (h.st === 'idle' || h.st === 'block' || (h.st === 'attack' && h.t > 0.1)) { h.st = 'dodge'; h.t = 0; h.inv = 0.36 * h.roll; var d = keys.left ? -1 : keys.right ? 1 : h.face; h.face = d; } }
function heroJump() { var h = hero; if (scene !== 'play') return; if (h.y >= GROUND && (h.st === 'idle')) h.vy = -620; }
function ATK() { return 0.32 / hero.aspd; }
function hurtHero(f, dmg) {
  var h = hero; if (h.inv > 0) return;
  if (h.st === 'block' && h.face === Math.sign(f.x - h.x)) {
    if (h.blockT < 0.18) { f.st = 'stun'; f.t = 0; fx.push(star(h.x + h.face * 30, h.y - 70, C.accent, 'Parry')); sfx(990, 0.12, 'square'); return; }
    dmg = dmg * (1 - h.blockK); fx.push(star(h.x + h.face * 30, h.y - 60, C.steel)); sfx(500, 0.06, 'square');
  } else { h.st = 'hurt'; h.t = 0; shake = 8; sfx(140, 0.15, 'sawtooth'); fx.push(star(h.x, h.y - 70, C.accent)); }
  h.hp -= dmg; h.flash = 0.15; h.x -= Math.sign(f.x - h.x) * 20;
  if (h.hp <= 0) { h.hp = 0; scene = 'over'; save.defeated += stats.defeated; if (wave - 1 > save.bestWave) save.bestWave = wave - 1; store(); }
}
function star(x, y, c, label) { return { x: x, y: y, t: 0, c: c, label: label }; }
function heroHits() {
  var h = hero, reach = h.combo === 3 ? 100 : 82, mult = h.combo === 3 ? 1.6 : 1, any = false;
  foes.forEach(function (f) {
    if (f.st === 'down') return; var dx = f.x - h.x; if (Math.sign(dx) !== h.face || Math.abs(dx) > reach + 20 * f.T.size || Math.abs(f.y - h.y) > 60) return;
    if (f.st !== 'wind' && f.st !== 'stun' && Math.random() < f.T.blocks && f.face === -h.face) { f.st = 'block'; f.t = 0; fx.push(star(f.x - h.face * 26, f.y - 60, C.steel)); sfx(520, 0.05, 'square'); return; }
    var d = h.dmg * mult; f.hp -= d; f.flash = 0.12; f.kb = h.face * (h.combo === 3 ? 340 : 120); any = true;
    if (f.st !== 'wind' || h.combo === 3) { f.st = 'hurt'; f.t = 0; }
    fx.push(star(f.x, f.y - 60 * f.T.size, C.accent)); if (h.leech) h.hp = Math.min(h.max, h.hp + h.leech);
    if (f.hp <= 0) { f.st = 'down'; f.t = 0; stats.defeated++; }
  });
  if (any) { shake = h.combo === 3 ? 7 : 3; sfx(h.combo === 3 ? 260 : 360, 0.08, 'square'); } else sfx(700, 0.04, 'triangle');
}

function update(dt) {
  time += dt; if (shake > 0) shake = Math.max(0, shake - dt * 30);
  if (msg) { msg.t += dt; if (msg.t > 1.6) msg = null; }
  fx.forEach(function (s) { s.t += dt; }); fx = fx.filter(function (s) { return s.t < 0.5; });
  if (scene !== 'play') return;
  var h = hero; h.t += dt; h.inv = Math.max(0, h.inv - dt); h.flash = Math.max(0, h.flash - dt);
  var spd = 260 * h.mv, mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (h.st === 'idle' || h.st === 'block') { if (keys.block) { if (h.st !== 'block') { h.st = 'block'; h.blockT = 0; } } else if (h.st === 'block') h.st = 'idle'; }
  if (h.st === 'block') h.blockT += dt;
  if (h.st === 'idle' || h.st === 'block') { var s = h.st === 'block' ? spd * 0.35 : spd; h.x += mx * s * dt; if (mx && h.st !== 'block') h.face = mx; if (mx) h.walk += dt * 10; }
  if (h.st === 'attack') { var A = ATK();
    if (!h.hitDone && h.t > A * 0.35) { h.hitDone = true; heroHits(); }
    if (h.t > A) { if (h.buffered && h.combo < 3) { h.combo++; h.t = 0; h.hitDone = false; h.buffered = false; if (mx) h.face = mx; } else { h.st = 'idle'; h.combo = 0; h.buffered = false; } } }
  if (h.st === 'dodge') { h.x += h.face * 720 * h.roll * dt * (1 - h.t / (0.38 * h.roll)); if (h.t > 0.38 * h.roll) h.st = 'idle'; }
  if (h.st === 'hurt' && h.t > 0.28) h.st = 'idle';
  h.vy += 1700 * dt; h.y += h.vy * dt; if (h.y > GROUND) { h.y = GROUND; h.vy = 0; } if (h.y < GROUND && h.st === 'idle') h.x += 0;
  h.x = Math.max(40, Math.min(AW - 40, h.x));
  // spawn
  var active = foes.filter(function (f) { return f.st !== 'down'; }).length;
  if (queue.length && active < Math.min(3, 1 + Math.ceil(wave / 2)) && (!msg || msg.t > 0.8)) spawn(queue.shift());
  foes.forEach(function (f) {
    f.t += dt; f.flash = Math.max(0, f.flash - dt); f.x += f.kb * dt; f.kb *= Math.pow(0.002, dt);
    var dx = h.x - f.x, dist = Math.abs(dx), T = f.T;
    if (f.st === 'down') return;
    if (f.st === 'walk' || f.st === 'idle') {
      f.face = Math.sign(dx) || f.face; f.cd -= dt;
      var want = T.reach - 10;
      if (dist > want) { f.x += f.face * T.speed * dt; f.walk += dt * 9; f.st = 'walk'; } else if (dist < want - 30) { f.x -= f.face * T.speed * 0.5 * dt; f.walk += dt * 6; } else f.st = 'idle';
      if (dist < T.reach + 10 && f.cd <= 0 && h.y > GROUND - 40) { f.st = 'wind'; f.t = 0; }
    } else if (f.st === 'wind') { if (f.t > T.wind) { f.st = 'strike'; f.t = 0; var ddx = h.x - f.x; if (Math.sign(ddx) === f.face && Math.abs(ddx) < T.reach + 24 && Math.abs(h.y - f.y) < 60) hurtHero(f, f.dmg); } }
    else if (f.st === 'strike') { if (f.t > 0.3) { f.st = 'walk'; f.cd = 0.9 + Math.random() * 1.2 - Math.min(0.5, wave * 0.04); } }
    else if (f.st === 'hurt') { if (f.t > 0.3) { f.st = 'walk'; f.cd = Math.max(f.cd, 0.35); } }
    else if (f.st === 'block') { if (f.t > 0.35) f.st = 'walk'; }
    else if (f.st === 'stun') { if (f.t > 0.9) { f.st = 'walk'; f.cd = 0.6; } }
  });
  // separation
  for (var i = 0; i < foes.length; i++) for (var j = i + 1; j < foes.length; j++) { var a = foes[i], b = foes[j]; if (a.st === 'down' || b.st === 'down') continue; var d = b.x - a.x, m = 50; if (Math.abs(d) < m) { var p = (m - Math.abs(d)) / 2 * (d < 0 ? -1 : 1); a.x -= p; b.x += p; } }
  foes.forEach(function (f) { if (f.queueIn) return; if (f.st !== 'down' && f.x > -80 && f.x < AW + 80) f.x = Math.max(-80, Math.min(AW + 80, f.x)); });
  foes = foes.filter(function (f) { return !(f.st === 'down' && f.t > 1.4); });
  if (!queue.length && !foes.length) waveDone();
}

// ---------- audio ----------
var ac = null;
function sfx(f, d, type) { try { if (!ac) return; var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f * 0.6, ac.currentTime + d); g.gain.setValueAtTime(0.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d + 0.02); } catch (e) {} }
function unlock() { try { if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); } catch (e) {} }

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function text(s, x, y, size, color, font, align) { ctx.font = size + 'px ' + (font || FT); ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
function poly(pts, fill) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }
function drawArena() {
  ctx.fillStyle = C.sky; ctx.fillRect(0, 0, AW, AH);
  // castle wall with crenellations
  ctx.fillStyle = C.wall; ctx.fillRect(0, 170, AW, GROUND - 150);
  for (var x = 0; x < AW; x += 80) ctx.fillRect(x, 140, 48, 34);
  ctx.strokeStyle = C.wallDark; ctx.lineWidth = 3;
  for (var y = 200; y < GROUND; y += 40) for (var x2 = ((y / 40) % 2) * 50; x2 < AW; x2 += 100) { ctx.strokeRect(x2, y, 100, 40); }
  // banners
  [160, 480, 800].forEach(function (bx, i) { ctx.fillStyle = C.dark; ctx.fillRect(bx - 4, 190, 8, 10); ctx.fillStyle = [C.hero, C.accent, C.foe][i]; ctx.beginPath(); ctx.moveTo(bx - 34, 200); ctx.lineTo(bx + 34, 200); ctx.lineTo(bx + 34, 320); ctx.lineTo(bx, 296); ctx.lineTo(bx - 34, 320); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.dark; ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(bx, 244, 14, 0, 7); ctx.fill(); });
  ctx.fillStyle = C.ground; ctx.fillRect(0, GROUND, AW, AH - GROUND);
  ctx.fillStyle = C.groundDark; for (var k = 0; k < 24; k++) ctx.fillRect((k * 137) % AW, GROUND + 20 + (k * 53) % 60, 18, 6);
  ctx.fillStyle = C.dark; ctx.fillRect(0, GROUND, AW, 4);
}
// a knight drawn facing right; s = size; pose fields
function drawKnight(x, y, face, s, col, pose) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face * s, s);
  ctx.lineWidth = 3 / s; ctx.strokeStyle = C.dark; ctx.lineJoin = 'round';
  if (pose.flash) ctx.filter = 'brightness(1.8)';
  if (pose.down) { ctx.rotate(-Math.min(1.5, pose.down * 4) * 1); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, pose.down - 0.8) * 1.6); }
  // shadow
  ctx.fillStyle = 'rgba(28,26,43,0.25)'; ctx.beginPath(); ctx.ellipse(0, 2, 34, 7, 0, 0, 7); ctx.fill();
  var lw = Math.sin(pose.walk || 0) * 10;
  // legs
  ctx.fillStyle = C.steelDark; rr(-16 + lw * 0.6, -36, 13, 36, 4); ctx.fill(); ctx.stroke(); rr(4 - lw * 0.6, -36, 13, 36, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.dark; rr(-18 + lw * 0.6, -8, 18, 9, 3); ctx.fill(); rr(3 - lw * 0.6, -8, 18, 9, 3); ctx.fill();
  // body + tabard
  var bob = pose.crouch ? 6 : 0; ctx.translate(0, bob);
  ctx.fillStyle = C.steel; rr(-22, -88, 44, 56, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; poly([-16, -82, 16, -82, 18, -30, 0, -22, -18, -30], col);
  ctx.fillStyle = C.ink; ctx.fillRect(-3, -76, 6, 36); ctx.fillRect(-11, -64, 22, 6);
  // back arm with shield
  var shieldUp = pose.block;
  ctx.save(); ctx.translate(shieldUp ? 20 : -6, shieldUp ? -64 : -62);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(14, -22); ctx.lineTo(14, 6); ctx.quadraticCurveTo(0, 26, -14, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(0, -4, 5, 0, 7); ctx.fill(); ctx.restore();
  // helmet
  ctx.fillStyle = C.steel; rr(-20, -132, 40, 46, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.dark; rr(2, -116, 18, 6, 2); ctx.fill(); ctx.fillRect(6, -106, 3, 10); ctx.fillRect(13, -106, 3, 10);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-6, -132); ctx.quadraticCurveTo(-30, -160, -40, -128); ctx.quadraticCurveTo(-24, -142, -10, -126); ctx.closePath(); ctx.fill(); ctx.stroke();
  // sword arm
  var a = pose.swing; // radians: -2 raised back, 0.9 forward
  ctx.save(); ctx.translate(10, -74); ctx.rotate(a);
  ctx.fillStyle = C.steel; rr(-6, -6, 30, 12, 6); ctx.fill(); ctx.stroke();
  ctx.translate(28, 0); ctx.fillStyle = C.dark; ctx.fillRect(-4, -14, 8, 28); ctx.fillStyle = C.accent; ctx.fillRect(-3, -4, 14, 8);
  ctx.fillStyle = C.ink; poly([10, -5, 66, -5, 76, 0, 66, 5, 10, 5], C.ink);
  ctx.restore();
  if (pose.trail) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 6 / s; ctx.beginPath(); ctx.arc(10, -74, 96, -1.2, 0.9); ctx.stroke(); }
  ctx.restore();
}
function heroPose() {
  var h = hero, p = { walk: h.walk, flash: h.flash > 0 };
  p.swing = -0.4;
  if (h.st === 'attack') { var A = ATK(), k = h.t / A; var from = h.combo === 2 ? 0.9 : -1.8, to = h.combo === 2 ? -1.6 : 1.0; if (h.combo === 3) { from = -2.4; to = 1.3; }
    p.swing = k < 0.35 ? from : k < 0.6 ? from + (to - from) * ((k - 0.35) / 0.25) : to; p.trail = k > 0.35 && k < 0.6; }
  if (h.st === 'block') { p.block = true; p.swing = -1.2; }
  if (h.st === 'dodge') p.crouch = true;
  if (h.st === 'hurt') p.swing = -0.9;
  return p;
}
function foePose(f) {
  var p = { walk: f.walk, flash: f.flash > 0, swing: -0.4 };
  if (f.st === 'wind') p.swing = -0.4 - Math.min(1, f.t / f.T.wind) * 1.8;
  if (f.st === 'strike') { p.swing = f.t < 0.08 ? -2.2 + f.t / 0.08 * 3.2 : 1.0; p.trail = f.t < 0.12; }
  if (f.st === 'block') { p.block = true; p.swing = -1.2; }
  if (f.st === 'down') p.down = f.t;
  return p;
}
function drawStars(x, y, t) { for (var i = 0; i < 3; i++) { var a = t * 5 + i * 2.1; drawStar(x + Math.cos(a) * 22, y + Math.sin(a) * 6, 7, C.accent); } }
function drawStar(x, y, r, c) { ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = C.dark; ctx.lineWidth = 2; ctx.stroke(); }
function bar(x, y, w, h, f, col) { ctx.fillStyle = C.dark; rr(x, y, w, h, 4); ctx.fill(); ctx.fillStyle = col; rr(x + 2, y + 2, Math.max(0, (w - 4) * f), h - 4, 3); ctx.fill(); }
function drawPlay() {
  drawArena();
  foes.forEach(function (f) {
    var s = f.T.size; drawKnight(f.x, f.y, f.face, s, f.T.col, foePose(f));
    if (f.st !== 'down') { bar(f.x - 34, f.y - 160 * s - 8, 68, 10, f.hp / f.max, C.foe); if (f.st === 'wind') drawStar(f.x, f.y - 160 * s - 28, 9, C.accent); if (f.st === 'stun') drawStars(f.x, f.y - 140 * s, time); }
    else drawStars(f.x, f.y - 40, time);
  });
  var hp = heroPose(); ctx.globalAlpha = hero.inv > 0 && hero.st === 'dodge' ? 0.55 : 1; drawKnight(hero.x, hero.y, hero.face, 1, C.hero, hp); ctx.globalAlpha = 1;
  fx.forEach(function (s) { var k = s.t / 0.5; ctx.globalAlpha = 1 - k; drawStar(s.x, s.y - k * 20, 10 + k * 8, s.c); if (s.label) text(s.label, s.x, s.y - 40 - k * 20, 18, C.ink, FD); ctx.globalAlpha = 1; });
  if (!portrait) drawHud();
  if (msg) { ctx.globalAlpha = Math.min(1, (1.6 - msg.t) * 3); text(msg.s, AW / 2 + 3, 123, 44, C.dark, FD); text(msg.s, AW / 2, 120, 44, C.ink, FD); ctx.globalAlpha = 1; }
}
function drawHud() {
  bar(16, 16, 260, 24, hero.hp / hero.max, C.hp); text(Math.ceil(hero.hp) + ' / ' + hero.max, 146, 29, 15, C.ink, FD);
  text('Wave ' + wave, AW - 16, 28, 22, C.ink, FD, 'right');
  text('Left ' + (queue.length + foes.filter(function (f) { return f.st !== 'down'; }).length), AW - 16, 56, 15, C.ink, FT, 'right');
}
function panel(x, y, w, h) { ctx.fillStyle = C.dark; rr(x + 6, y + 6, w, h, 16); ctx.fill(); ctx.fillStyle = C.panel; rr(x, y, w, h, 16); ctx.fill(); }
function btn(id, label, x, y, w, h, primary, sub, selected) {
  buttons.push({ id: id, x: x, y: y, w: w, h: h });
  ctx.fillStyle = C.dark; rr(x + 4, y + 4, w, h, 8); ctx.fill(); ctx.fillStyle = primary || selected ? C.accent : C.steel; rr(x, y, w, h, 8); ctx.fill();
  if (sub) { text(label, x + w / 2, y + h / 2 - 12, 20, C.dark, FD); text(sub, x + w / 2, y + h / 2 + 14, 15, C.dark); } else text(label, x + w / 2, y + h / 2 + 1, 20, C.dark, FD);
}
function drawTitle() {
  drawArena();
  drawKnight(AW / 2 - 140, GROUND, 1, 1.4, C.hero, { swing: -1.6 + Math.sin(time * 2) * 0.2, walk: 0 });
  drawKnight(AW / 2 + 140, GROUND, -1, 1.4, C.foe, { swing: -0.4, block: true, walk: 0 });
  text('Knight Clash', AW / 2 + 4, 84, 56, C.dark, FD); text('Knight Clash', AW / 2, 80, 56, C.ink, FD);
  if (portrait) return;
  btn('start', 'Fight', AW / 2 - 90, 120, 180, 56, true);
  if (save.bestWave) text('Best wave ' + save.bestWave + '   Knights defeated ' + save.defeated, AW / 2, 200, 16, C.dark, FD);
  if (!portrait) text('Move A D or arrows   Jump W   Attack J   Block K   Dodge L', AW / 2, AH - 30, 15, C.dark, FT);
}
function drawUpgrade() {
  drawPlay(); if (portrait) return; ctx.fillStyle = 'rgba(28,26,43,0.6)'; ctx.fillRect(0, 0, AW, AH);
  text('Wave ' + wave + ' cleared', AW / 2, 90, 40, C.ink, FD); text('Pick one', AW / 2, 136, 18, C.muted);
  for (var i = 0; i < 3; i++) btn('up' + i, offers[i].name, AW / 2 - 450 + i * 310, 200, 280, 120, false, offers[i].desc, i === selOffer);
}
function drawOver() {
  drawPlay(); if (portrait) return; ctx.fillStyle = 'rgba(28,26,43,0.6)'; ctx.fillRect(0, 0, AW, AH);
  panel(AW / 2 - 220, 120, 440, 280);
  text('Knocked out', AW / 2, 176, 40, C.ink, FD); text('Reached wave ' + wave + '   Defeated ' + stats.defeated, AW / 2, 232, 18, C.muted);
  text('Best wave ' + save.bestWave, AW / 2, 266, 18, C.accent, FD);
  btn('start', 'Fight again', AW / 2 - 200, 310, 190, 56, true); btn('title', 'Title', AW / 2 + 10, 310, 190, 56);
}
// touch controls
var CTRL = [{ k: 'left', l: 'Left' }, { k: 'right', l: 'Right' }, { k: 'jump', l: 'Jump' }, { k: 'block', l: 'Block' }, { k: 'dodge', l: 'Dodge' }, { k: 'attack', l: 'Hit' }];
function layoutCtrl() {
  ctrl = []; if (!(portrait || touchUI)) return;
  if (portrait) { var top = oy + AH * sc + 12, avail = H - top - 12, bh = Math.min(84, (avail - 12) / 2), bw = (W - 16 * 2 - 12 * 2) / 3;
    var order = [['left', 'right', 'jump'], ['block', 'dodge', 'attack']];
    for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) ctrl.push({ k: order[r][c], x: 16 + c * (bw + 12), y: top + r * (bh + 12), w: bw, h: bh }); }
  else { var s = Math.min(80, H * 0.13); var y = H - s - 16;
    ctrl.push({ k: 'left', x: 16, y: y, w: s, h: s }, { k: 'right', x: 28 + s, y: y, w: s, h: s }, { k: 'jump', x: 22 + s / 2, y: y - s - 12, w: s, h: s });
    ctrl.push({ k: 'attack', x: W - 16 - s, y: y, w: s, h: s }, { k: 'block', x: W - 28 - 2 * s, y: y, w: s, h: s }, { k: 'dodge', x: W - 16 - s, y: y - s - 12, w: s, h: s }); }
}
function drawCtrl() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctrl.forEach(function (b) { var on = keys[b.k] || (pressed[b.k] > 0); ctx.globalAlpha = portrait ? 1 : 0.75;
    ctx.fillStyle = C.dark; rr(b.x + 4, b.y + 4, b.w, b.h, 16); ctx.fill(); ctx.fillStyle = on ? C.accent : b.k === 'attack' ? C.foe : C.panel; rr(b.x, b.y, b.w, b.h, 16); ctx.fill();
    text(CTRL.filter(function (c) { return c.k === b.k; })[0].l, b.x + b.w / 2, b.y + b.h / 2, 18, C.ink, FD); ctx.globalAlpha = 1; });
}
function sbtn(id, label, x, y, w, h, primary, sub) { btn(id, label, x, y, w, h, primary, sub); buttons[buttons.length - 1].scr = true; }
function drawPortraitPanel() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); var top = oy + AH * sc + 24, w = W - 32;
  if (scene === 'title') {
    sbtn('start', 'Fight', 16, top, w, 64, true);
    if (save.bestWave) { text('Best wave ' + save.bestWave, 16, top + 100, 18, C.ink, FD, 'left'); text('Knights defeated ' + save.defeated, 16, top + 128, 15, C.muted, FT, 'left'); }
    text('Tap Hit to swing, Block to guard, Dodge to roll.', 16, H - 32, 15, C.muted, FT, 'left');
  } else if (scene === 'upgrade') {
    text('Wave ' + wave + ' cleared', 16, top + 20, 22, C.ink, FD, 'left'); text('Pick one', W - 16, top + 20, 15, C.muted, FT, 'right');
    var bh = Math.min(80, (H - top - 48 - 24) / 3 - 12);
    for (var i = 0; i < 3; i++) { var y = top + 48 + i * (bh + 12); buttons.push({ id: 'up' + i, x: 16, y: y, w: w, h: bh, scr: true });
      ctx.fillStyle = C.dark; rr(20, y + 4, w, bh, 8); ctx.fill(); ctx.fillStyle = i === selOffer ? C.accent : C.steel; rr(16, y, w, bh, 8); ctx.fill();
      text(offers[i].name, 32, y + bh / 2 - 12, 18, C.dark, FD, 'left'); text(offers[i].desc, 32, y + bh / 2 + 14, 15, C.dark, FT, 'left'); }
  } else {
    text('Knocked out', 16, top + 24, 22, C.ink, FD, 'left');
    text('Reached wave ' + wave + '   Defeated ' + stats.defeated, 16, top + 60, 15, C.muted, FT, 'left');
    text('Best wave ' + save.bestWave, 16, top + 88, 15, C.accent, FD, 'left');
    var bw = (w - 12) / 2; sbtn('start', 'Fight again', 16, top + 120, bw, 56, true); sbtn('title', 'Title', 28 + bw, top + 120, bw, 56);
  }
}
function frame() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.panel; ctx.fillRect(0, 0, W, H);
  var sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + sx), dpr * (oy + sy)); buttons = [];
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, AW, AH); ctx.clip();
  if (scene === 'title') drawTitle(); else if (scene === 'play') drawPlay(); else if (scene === 'upgrade') drawUpgrade(); else drawOver();
  ctx.restore();
  if (portrait && (scene === 'play' || scene === 'upgrade' || scene === 'over') && oy > 72) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); var hy = oy - 64;
    bar(16, hy, W - 32, 24, hero.hp / hero.max, C.hp); text(Math.ceil(hero.hp) + ' / ' + hero.max, W / 2, hy + 13, 15, C.ink, FD);
    text('Wave ' + wave, 16, hy + 48, 22, C.ink, FD, 'left'); text('Left ' + (queue.length + foes.filter(function (f) { return f.st !== 'down'; }).length), W - 16, hy + 48, 15, C.ink, FT, 'right'); }
  if (portrait && (scene === 'upgrade' || scene === 'over' || scene === 'title')) drawPortraitPanel();
  if (scene === 'play') drawCtrl();
  for (var k in pressed) pressed[k] -= 1;
}
var last = 0;
function loop(ts) { var dt = Math.min(0.033, (ts - last) / 1000 || 0); last = ts; update(dt); frame(); requestAnimationFrame(loop); }
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  portrait = H > W * 1.05;
  if (portrait) { sc = W / AW; var ctrlH = Math.min(220, H * 0.3); sc = Math.min(sc, (H - ctrlH - 24) / AH); ox = (W - AW * sc) / 2; oy = Math.max(12, (H - ctrlH - AH * sc) / 2); }
  else { sc = Math.min(W / AW, H / AH); ox = (W - AW * sc) / 2; oy = (H - AH * sc) / 2; }
  layoutCtrl();
}
// input
var KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump', j: 'attack', J: 'attack', z: 'attack', Z: 'attack', k: 'block', K: 'block', x: 'block', X: 'block', l: 'dodge', L: 'dodge', c: 'dodge', C: 'dodge', Shift: 'dodge' };
function press(k) { pressed[k] = 6; if (k === 'attack') heroAttack(); if (k === 'dodge') heroDodge(); if (k === 'jump') heroJump(); }
addEventListener('keydown', function (e) { unlock(); var k = KEYMAP[e.key];
  if (scene === 'upgrade') { if (e.key === 'ArrowLeft' || e.key === 'a') selOffer = (selOffer + 2) % 3; if (e.key === 'ArrowRight' || e.key === 'd') selOffer = (selOffer + 1) % 3; if (e.key === 'Enter' || e.key === ' ' || e.key === 'j') act('up' + selOffer); e.preventDefault(); return; }
  if ((scene === 'title' || scene === 'over') && (e.key === 'Enter' || e.key === ' ')) { act('start'); e.preventDefault(); return; }
  if (k) { if (!keys[k]) press(k); keys[k] = true; e.preventDefault(); } });
addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) keys[k] = false; });
addEventListener('blur', function () { keys = {}; });
function act(id) {
  if (id === 'start') startRun(); else if (id === 'title') scene = 'title';
  else if (id.indexOf('up') === 0 && scene === 'upgrade') { apply(offers[+id.slice(2)].id); nextWave(); scene = 'play'; }
}
var touches = {};
function ctrlAt(x, y) { for (var i = 0; i < ctrl.length; i++) { var b = ctrl[i]; if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) return b.k; } return null; }
cv.addEventListener('pointerdown', function (e) { unlock(); if (e.pointerType === 'touch' && !touchUI) { touchUI = true; layoutCtrl(); }
  var r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  if (scene === 'play') { var k = ctrlAt(px, py); if (k) { touches[e.pointerId] = k; if (k === 'left' || k === 'right' || k === 'block') keys[k] = true; press(k); try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; }
    if (e.pointerType === 'mouse') { if (e.button === 2) { keys.block = true; touches[e.pointerId] = 'block'; } else heroAttack(); } return; }
  var bx = (px - ox) / sc, by = (py - oy) / sc;
  for (var i = buttons.length - 1; i >= 0; i--) { var b = buttons[i]; if (b.scr) { if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { act(b.id); return; } continue; } if (bx >= b.x && bx <= b.x + b.w && by >= b.y && by <= b.y + b.h) { act(b.id); return; } } });
function release(e) { var k = touches[e.pointerId]; if (k) { if (k === 'left' || k === 'right' || k === 'block') keys[k] = false; delete touches[e.pointerId]; } }
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
addEventListener('resize', resize);
resize(); requestAnimationFrame(loop);
window.__kc = { start: startRun, state: function () { return { scene: scene, wave: wave, hp: hero && hero.hp, foes: foes && foes.length }; }, pick: function (i) { act('up' + i); }, clear: function () { queue = []; foes = []; waveDone(); } };
})();
