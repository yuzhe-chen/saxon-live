(function () {
'use strict';
var C = { night: '#141c3a', board: '#1f2c5a', line: '#33447e', ink: '#ffffff', muted: '#a9b6dd', peg: '#4fa8ff', target: '#ff8a1f', bonus: '#3ccf6e', free: '#ffd23f', dark: '#0b1029' };
var FD = '"Arial Black","Arial Bold",Gadget,sans-serif', FT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var SAVE = 'pegdrop.v1';
var BW = 600, BH = 860, BALLR = 8, PEGR = 10, G = 980, SPEED = 640;
var cv = document.getElementById('c'), ctx = cv.getContext('2d');
var W = 0, H = 0, dpr = 1, sc = 1, ox = 0, oy = 0;

function load() { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } }
var save = load(); save.unlocked = save.unlocked || 1; save.best = save.best || {};
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- levels: each returns a list of pegs {x,y,move?} ----------
function P(x, y) { return { x: x, y: y }; }
var LEVELS = [
  { name: 'First Rows', build: function () { var a = []; for (var r = 0; r < 7; r++) for (var c = 0; c < 10; c++) { var x = 60 + c * 54 + (r % 2 ? 27 : 0); if (x < 560) a.push(P(x, 220 + r * 62)); } return a; } },
  { name: 'Arches', build: function () { var a = []; [140, 210, 280].forEach(function (rad, i) { for (var k = 0; k <= 12; k++) { var t = Math.PI + Math.PI * k / 12; a.push(P(300 + Math.cos(t) * rad, 640 + Math.sin(t) * rad * 1.3)); } }); for (var c = 0; c < 9; c++) a.push(P(80 + c * 55, 700)); return a; } },
  { name: 'Diamonds', build: function () { var a = []; [[150, 330], [450, 330], [300, 520], [150, 690], [450, 690]].forEach(function (d) { for (var r = -3; r <= 3; r++) { var n = 4 - Math.abs(r); for (var k = 0; k < n; k++) a.push(P(d[0] + (k - (n - 1) / 2) * 30, d[1] + r * 26)); } }); return a; } },
  { name: 'Funnel', build: function () { var a = []; for (var k = 0; k < 11; k++) { a.push(P(50 + k * 22, 240 + k * 34)); a.push(P(550 - k * 22, 240 + k * 34)); } for (var r = 0; r < 4; r++) for (var c = 0; c < 4 - r; c++) a.push(P(300 + (c - (3 - r) / 2) * 40, 300 + r * 50)); for (var c2 = 0; c2 < 8; c2++) a.push(P(90 + c2 * 60, 700 + (c2 % 2) * 30)); return a; } },
  { name: 'Rings', build: function () { var a = []; [[180, 380, 80], [420, 380, 80], [300, 600, 100]].forEach(function (g) { var n = Math.round(g[2] / 7); for (var k = 0; k < n; k++) { var t = k / n * Math.PI * 2; a.push(P(g[0] + Math.cos(t) * g[2], g[1] + Math.sin(t) * g[2])); } a.push(P(g[0], g[1])); }); return a; } },
  { name: 'Waves', build: function () { var a = []; for (var r = 0; r < 6; r++) for (var c = 0; c < 13; c++) a.push(P(40 + c * 43, 240 + r * 80 + Math.sin(c * 0.7 + r) * 26)); return a; } },
  { name: 'Spinner', build: function () { var a = []; for (var k = 0; k < 16; k++) a.push({ x: 300, y: 450, move: { type: 'orbit', cx: 300, cy: 450, r: 120, a: k / 16 * Math.PI * 2, s: 0.6 } }); for (var k2 = 0; k2 < 8; k2++) a.push({ x: 300, y: 450, move: { type: 'orbit', cx: 300, cy: 450, r: 60, a: k2 / 8 * Math.PI * 2, s: -0.9 } }); for (var c = 0; c < 10; c++) { a.push(P(45 + c * 57, 250)); a.push(P(45 + c * 57, 680)); } return a; } },
  { name: 'Sliders', build: function () { var a = []; for (var r = 0; r < 4; r++) for (var c = 0; c < 8; c++) a.push({ x: 0, y: 0, move: { type: 'slide', bx: 40 + c * 70, y: 250 + r * 120, amp: 50, s: r % 2 ? 0.9 : -0.9, p: 0 } }); for (var c2 = 0; c2 < 6; c2++) for (var k = 0; k < 3; k++) a.push(P(75 + c2 * 90, 310 + k * 120)); return a; } },
  { name: 'Hourglass', build: function () { var a = []; for (var r = 0; r < 12; r++) { var w = Math.abs(r - 5.5) * 42 + 20; var n = Math.max(1, Math.round(w / 34)); for (var k = 0; k <= n; k++) a.push(P(300 - w + k * (2 * w / n), 220 + r * 46)); } return a; } }
];

// ---------- state ----------
var scene = 'menu', lvl = 0, pegs = [], balls = 10, score = 0, aim = Math.PI / 2, ball = null, time = 0, shotScore = 0, shotHits = 0;
var bucket = { x: 300, w: 92, y: 812 }, floaters = [], pops = [], buttons = [], keys = {}, result = null, pointerAim = false;

function startLevel(i) {
  lvl = i; var raw = LEVELS[i].build(); var R = rng(1000 + i * 77);
  pegs = raw.map(function (p) { return { x: p.x, y: p.y, move: p.move, kind: 'peg', lit: false, gone: false, glow: 0 }; });
  var nOrange = Math.min(Math.round(pegs.length * 0.24), 22), idx = pegs.map(function (_, k) { return k; });
  for (var k = idx.length - 1; k > 0; k--) { var j = Math.floor(R() * (k + 1)); var t = idx[k]; idx[k] = idx[j]; idx[j] = t; }
  for (k = 0; k < nOrange; k++) pegs[idx[k]].kind = 'target';
  pegs[idx[nOrange]].kind = 'bonus'; if (pegs.length > 60) pegs[idx[nOrange + 1]].kind = 'bonus';
  balls = 10; score = 0; ball = null; time = 0; floaters = []; pops = []; result = null; scene = 'play'; movePegs(0);
}
function targetsLeft() { var n = 0; for (var i = 0; i < pegs.length; i++) if (pegs[i].kind === 'target' && !pegs[i].gone) n++; return n; }
function targetsTotal() { var n = 0; for (var i = 0; i < pegs.length; i++) if (pegs[i].kind === 'target') n++; return n; }
function movePegs(t) {
  for (var i = 0; i < pegs.length; i++) { var p = pegs[i], m = p.move; if (!m) continue;
    if (m.type === 'orbit') { var a = m.a + t * m.s; p.x = m.cx + Math.cos(a) * m.r; p.y = m.cy + Math.sin(a) * m.r; }
    else if (m.type === 'slide') { p.x = m.bx + 10 + (Math.sin(t * m.s) * 0.5 + 0.5) * m.amp; p.y = m.y; } }
}
var LX = 300, LY = 92;
function fire() {
  if (scene !== 'play' || ball || balls <= 0 || result) return;
  balls--; shotScore = 0; shotHits = 0;
  ball = { x: LX + Math.cos(aim) * 40, y: LY + Math.sin(aim) * 40, vx: Math.cos(aim) * SPEED, vy: Math.sin(aim) * SPEED, still: 0, lx: 0, ly: 0, t: 0 };
  ball.lx = ball.x; ball.ly = ball.y; sfx(330, 0.08, 'square');
}
function multiplier() { var t = targetsTotal(), l = targetsLeft(), f = t ? 1 - l / t : 0; return f >= 0.9 ? 5 : f >= 0.66 ? 3 : f >= 0.33 ? 2 : 1; }
function hitPeg(p) {
  if (!p.lit) { p.lit = true; shotHits++; var base = p.kind === 'target' ? 100 : p.kind === 'bonus' ? 50 : 10; var pts = base * multiplier();
    shotScore += pts; score += pts; floaters.push({ x: p.x, y: p.y - 14, t: 0, s: '+' + pts, c: p.kind === 'target' ? C.target : C.ink });
    if (p.kind === 'bonus') { balls++; floaters.push({ x: p.x, y: p.y - 34, t: 0, s: 'Extra ball', c: C.bonus }); }
    sfx(420 + Math.min(shotHits, 24) * 40, 0.06, 'triangle'); }
  p.glow = 1;
}
function clearLit() { for (var i = 0; i < pegs.length; i++) { var p = pegs[i]; if (p.lit && !p.gone) { p.gone = true; pops.push({ x: p.x, y: p.y, t: 0, c: colorOf(p) }); } } }
function endShot(caught) {
  clearLit(); if (caught) { balls++; floaters.push({ x: bucket.x, y: bucket.y - 30, t: 0, s: 'Free ball', c: C.free }); sfx(880, 0.15, 'sine'); }
  if (shotHits >= 10) floaters.push({ x: 300, y: 160, t: 0, s: shotHits + ' peg streak', c: C.ink });
  ball = null;
  if (targetsLeft() === 0) { var bonus = balls * 500; score += bonus; finish(true, bonus); }
  else if (balls <= 0) finish(false, 0);
}
function finish(won, bonus) {
  var prev = save.best[lvl] || 0; var nb = won && score > prev;
  if (won) { if (nb) save.best[lvl] = score; if (save.unlocked < Math.min(LEVELS.length, lvl + 2)) save.unlocked = Math.min(LEVELS.length, lvl + 2); store(); }
  result = { won: won, bonus: bonus, newBest: nb, t: 0 }; sfx(won ? 660 : 200, 0.3, won ? 'triangle' : 'sawtooth');
}

function step(dt) {
  time += dt; movePegs(time);
  bucket.x = 300 + Math.sin(time * 0.9) * 230;
  if (scene === 'play' && !ball && !result) { if (keys.ArrowLeft) aim = Math.min(Math.PI - 0.1, aim + dt * 1.4); if (keys.ArrowRight) aim = Math.max(0.1, aim - dt * 1.4); }
  if (ball) {
    var sub = 6, h = dt / sub;
    for (var s = 0; s < sub && ball; s++) {
      ball.vy += G * h; ball.x += ball.vx * h; ball.y += ball.vy * h; ball.t += h;
      if (ball.x < BALLR) { ball.x = BALLR; ball.vx = Math.abs(ball.vx) * 0.85; }
      if (ball.x > BW - BALLR) { ball.x = BW - BALLR; ball.vx = -Math.abs(ball.vx) * 0.85; }
      for (var i = 0; i < pegs.length; i++) { var p = pegs[i]; if (p.gone) continue; var dx = ball.x - p.x, dy = ball.y - p.y, d2 = dx * dx + dy * dy, rr = BALLR + PEGR;
        if (d2 < rr * rr) { var d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d; ball.x = p.x + nx * rr; ball.y = p.y + ny * rr;
          var vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= 1.72 * vn * nx; ball.vy -= 1.72 * vn * ny; }
          hitPeg(p); } }
      var sp = Math.hypot(ball.vx, ball.vy); if (sp > 1100) { ball.vx *= 1100 / sp; ball.vy *= 1100 / sp; }
      if (ball.y > bucket.y - 4 && ball.y < bucket.y + 14 && Math.abs(ball.x - bucket.x) < bucket.w / 2 - 6 && ball.vy > 0) { endShot(true); break; }
      if (ball.y > BH + 20) { endShot(false); break; }
    }
    if (ball) { ball.still += dt; if (ball.still > 1.2) { if (Math.hypot(ball.x - ball.lx, ball.y - ball.ly) < 24) { clearLit(); ball.vy -= 200; ball.vx += (Math.random() - 0.5) * 200; } ball.still = 0; ball.lx = ball.x; ball.ly = ball.y; } }
  }
  for (var k = 0; k < pegs.length; k++) if (pegs[k].glow > 0) pegs[k].glow = Math.max(0, pegs[k].glow - dt * 3);
  floaters.forEach(function (f) { f.t += dt; }); floaters = floaters.filter(function (f) { return f.t < 1.1; });
  pops.forEach(function (f) { f.t += dt; }); pops = pops.filter(function (f) { return f.t < 0.4; });
  if (result) result.t += dt;
}

// ---------- audio ----------
var ac = null;
function sfx(f, d, type) { try { if (!ac) return; var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d + 0.02); } catch (e) {} }
function unlockAudio() { try { if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); } catch (e) {} }

// ---------- drawing ----------
function colorOf(p) { return p.kind === 'target' ? C.target : p.kind === 'bonus' ? C.bonus : C.peg; }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function text(s, x, y, size, color, font, align) { ctx.font = size + 'px ' + (font || FT); ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
function button(id, label, x, y, w, h, primary, disabled) {
  buttons.push({ id: id, x: x, y: y, w: w, h: h, disabled: disabled });
  ctx.fillStyle = C.dark; rr(x + 4, y + 4, w, h, 8); ctx.fill();
  ctx.fillStyle = disabled ? C.line : primary ? C.target : C.peg; rr(x, y, w, h, 8); ctx.fill();
  text(label, x + w / 2, y + h / 2 + 1, 20, disabled ? C.muted : C.dark, FD);
}
function drawPeg(p) {
  var c = colorOf(p); var r = PEGR + p.glow * 3;
  ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, r, 0, 7); ctx.fill();
  ctx.fillStyle = p.lit ? C.ink : c; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = p.lit ? c : C.dark; ctx.lineWidth = 3; ctx.stroke();
  if (!p.lit) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(p.x - 3, p.y - 3, 3, 0, 7); ctx.fill(); }
}
function drawLauncher() {
  ctx.save(); ctx.translate(LX, LY); ctx.rotate(aim - Math.PI / 2);
  ctx.fillStyle = C.dark; rr(-12, 0, 24, 46, 6); ctx.fill(); ctx.fillStyle = C.muted; rr(-9, 2, 18, 40, 5); ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(LX, LY, 24, 0, 7); ctx.fill(); ctx.fillStyle = C.target; ctx.beginPath(); ctx.arc(LX, LY, 19, 0, 7); ctx.fill();
  ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(LX, LY, 7, 0, 7); ctx.fill();
}
function drawGuide() {
  var x = LX + Math.cos(aim) * 40, y = LY + Math.sin(aim) * 40, vx = Math.cos(aim) * SPEED, vy = Math.sin(aim) * SPEED, h = 1 / 60;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (var i = 0; i < 46; i++) { vy += G * h; x += vx * h; y += vy * h; if (x < BALLR || x > BW - BALLR) { vx = -vx; }
    var hit = false; for (var k = 0; k < pegs.length; k++) { var p = pegs[k]; if (!p.gone && Math.hypot(p.x - x, p.y - y) < PEGR + BALLR) { hit = true; break; } }
    if (hit) break; if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); } }
}
function drawBucket() {
  var b = bucket; ctx.fillStyle = C.dark; rr(b.x - b.w / 2 + 4, b.y + 4, b.w, 30, 8); ctx.fill();
  ctx.fillStyle = C.free; rr(b.x - b.w / 2, b.y, b.w, 30, 8); ctx.fill();
  ctx.fillStyle = C.dark; rr(b.x - b.w / 2 + 10, b.y + 8, b.w - 20, 6, 3); ctx.fill();
}
function drawBoard() {
  ctx.fillStyle = C.board; rr(0, 0, BW, BH, 16); ctx.fill();
  ctx.strokeStyle = C.line; ctx.lineWidth = 2; for (var y = 150; y < 800; y += 50) { ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(BW - 16, y); ctx.stroke(); }
}
function drawHUD() {
  text(LEVELS[lvl].name, 24, 34, 20, C.ink, FD, 'left');
  text(String(score), BW - 24, 34, 26, C.ink, FD, 'right');
  // balls column
  for (var i = 0; i < Math.min(balls, 15); i++) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(24, 80 + i * 22, 7, 0, 7); ctx.fill(); }
  text(String(balls), 24, 80 + Math.min(balls, 15) * 22 + 6, 16, C.muted, FD);
  var l = targetsLeft(); ctx.fillStyle = C.target; ctx.beginPath(); ctx.arc(BW - 72, 72, 9, 0, 7); ctx.fill();
  text(String(l), BW - 24, 73, 20, C.target, FD, 'right');
  var m = multiplier(); if (m > 1) text('x' + m, BW - 24, 104, 16, C.free, FD, 'right');
}
function drawPlay() {
  drawBoard(); drawHUD();
  if (!ball && !result && balls > 0) drawGuide();
  for (var i = 0; i < pegs.length; i++) if (!pegs[i].gone) drawPeg(pegs[i]);
  pops.forEach(function (p) { ctx.strokeStyle = p.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, PEGR + p.t * 50, 0, 7); ctx.stroke(); });
  drawBucket(); drawLauncher();
  if (ball) { ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(ball.x + 2, ball.y + 3, BALLR, 0, 7); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(ball.x, ball.y, BALLR, 0, 7); ctx.fill(); }
  floaters.forEach(function (f) { ctx.globalAlpha = 1 - f.t / 1.1; text(f.s, f.x, f.y - f.t * 30, 16, f.c, FD); ctx.globalAlpha = 1; });
  if (result && result.t > 0.5) {
    ctx.fillStyle = 'rgba(11,16,41,0.8)'; ctx.fillRect(0, 0, BW, BH);
    ctx.fillStyle = C.board; rr(80, 260, 440, 320, 16); ctx.fill();
    text(result.won ? 'Level clear' : 'Out of balls', 300, 316, 40, result.won ? C.target : C.ink, FD);
    text('Score ' + score, 300, 376, 26, C.ink, FD);
    if (result.won && result.bonus) text('Ball bonus ' + result.bonus, 300, 414, 16, C.muted);
    if (result.newBest) text('New best', 300, 440, 16, C.free, FD);
    if (result.won && lvl + 1 < LEVELS.length) { button('next', 'Next level', 110, 480, 180, 56, true); button('levels', 'Levels', 310, 480, 180, 56); }
    else { button('retry', 'Try again', 110, 480, 180, 56, true); button('levels', 'Levels', 310, 480, 180, 56); }
  }
}
function drawMenu() {
  ctx.fillStyle = C.board; rr(0, 0, BW, BH, 16); ctx.fill();
  // focal object: a big drawn launcher and a cluster of pegs
  var t = time;
  for (var i = 0; i < 9; i++) { var a = t * 0.5 + i / 9 * Math.PI * 2; drawPeg({ x: 300 + Math.cos(a) * 200, y: 150 + Math.sin(a) * 70, kind: i % 3 ? 'peg' : 'target', glow: 0, lit: false }); }
  text('Peg Drop', 300, 150, 40, C.ink, FD);
  text('Aim, fire, clear every orange peg', 300, 264, 20, C.muted);
  var cols = 3, bw = 160, bh = 104, gx = 24, x0 = (BW - (cols * bw + (cols - 1) * gx)) / 2;
  for (var k = 0; k < LEVELS.length; k++) { var cx = x0 + (k % cols) * (bw + gx), cy = 320 + Math.floor(k / cols) * (bh + gx); var locked = k >= save.unlocked;
    buttons.push({ id: 'lvl' + k, x: cx, y: cy, w: bw, h: bh, disabled: locked });
    ctx.fillStyle = C.dark; rr(cx + 4, cy + 4, bw, bh, 16); ctx.fill(); ctx.fillStyle = locked ? C.line : k === sel ? C.target : C.night; rr(cx, cy, bw, bh, 16); ctx.fill();
    text(String(k + 1), cx + 20, cy + 26, 26, locked ? C.muted : (k === sel ? C.dark : C.ink), FD, 'left');
    text(LEVELS[k].name, cx + 20, cy + 60, 20, locked ? C.muted : (k === sel ? C.dark : C.ink), FT, 'left');
    text(save.best[k] ? 'Best ' + save.best[k] : (locked ? 'Locked' : 'New'), cx + 20, cy + 86, 16, locked ? C.muted : (k === sel ? C.dark : C.muted), FT, 'left'); }
}
var sel = 0;
function frame() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy); buttons = [];
  if (scene === 'menu') drawMenu(); else drawPlay();
  if (scene === 'play' && !result) { // levels button in corner
    buttons.push({ id: 'levels', x: BW - 120, y: 122, w: 104, h: 32 });
    text('Levels', BW - 24, 138, 20, C.muted, FT, 'right');
  }
}
var last = 0;
function loop(ts) { var dt = Math.min(0.033, (ts - last) / 1000 || 0); last = ts; step(dt); frame(); requestAnimationFrame(loop); }

function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); sc = Math.min(W / BW, H / BH); ox = (W - BW * sc) / 2; oy = (H - BH * sc) / 2; }
function toBoard(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc }; }
function hitButton(p) { for (var i = buttons.length - 1; i >= 0; i--) { var b = buttons[i]; if (b.h && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; }
function act(id) {
  if (id === 'levels') { scene = 'menu'; sel = lvl; ball = null; }
  else if (id === 'next') startLevel(lvl + 1);
  else if (id === 'retry') startLevel(lvl);
  else if (id.indexOf('lvl') === 0) startLevel(+id.slice(3));
}
function setAim(p) { var a = Math.atan2(p.y - LY, p.x - LX); if (a < 0) a = p.x < LX ? Math.PI - 0.1 : 0.1; aim = Math.max(0.1, Math.min(Math.PI - 0.1, a)); }
var down = null;
cv.addEventListener('pointerdown', function (e) { unlockAudio(); var p = toBoard(e); var b = hitButton(p); if (b) { if (!b.disabled) act(b.id); down = null; return; }
  down = { id: e.pointerId, type: e.pointerType }; if (scene === 'play') setAim(p); });
cv.addEventListener('pointermove', function (e) { if (scene !== 'play' || ball || result) return; var p = toBoard(e); if (e.pointerType === 'mouse' || down) setAim(p); });
cv.addEventListener('pointerup', function (e) { if (down && scene === 'play' && !hitButton(toBoard(e))) { setAim(toBoard(e)); fire(); } down = null; });
addEventListener('keydown', function (e) { unlockAudio(); keys[e.key] = true;
  if (scene === 'menu') {
    if (e.key === 'ArrowRight') sel = Math.min(save.unlocked - 1, sel + 1); if (e.key === 'ArrowLeft') sel = Math.max(0, sel - 1);
    if (e.key === 'ArrowDown') sel = Math.min(save.unlocked - 1, sel + 3); if (e.key === 'ArrowUp') sel = Math.max(0, sel - 3);
    if (e.key === 'Enter' || e.key === ' ') startLevel(sel);
  } else {
    if (e.key === ' ' || e.key === 'Enter') { if (result && result.t > 0.5) act(result.won && lvl + 1 < LEVELS.length ? 'next' : 'retry'); else fire(); }
    if (e.key === 'Escape') act('levels');
  }
  if (/^(Arrow| )/.test(e.key)) e.preventDefault(); });
addEventListener('keyup', function (e) { keys[e.key] = false; });
addEventListener('resize', resize);
resize(); requestAnimationFrame(loop);
window.__pegdrop = { start: startLevel, fire: fire, state: function () { return { scene: scene, balls: balls, score: score, left: targetsLeft(), ball: !!ball }; } };
})();
