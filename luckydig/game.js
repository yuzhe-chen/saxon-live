(function () {
'use strict';
var C = { sea: '#1b4d5c', map: '#2e7d74', line: '#225f58', sand: '#e0b25c', sandDark: '#b98a3a', earth: '#4a3426', earthDark: '#36251b', ink: '#ffffff', dark: '#13262b', muted: '#a9cfc8', accent: '#ffcd3c', amethyst: '#a565f0', emerald: '#3fd17a', ruby: '#ff4d6a', diamond: '#bff3ff', rock: '#8b8f99', panel: '#163b45' };
var FD = '"Arial Black","Arial Bold",Gadget,sans-serif', FT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var SAVE = 'luckydig.v1', BW = 600, BH = 860, N = 4, TS = 128, GAP = 12, GX = 26, GY = 168, CELLS = 6;
var cv = document.getElementById('c'), ctx = cv.getContext('2d'), W, H, dpr, sc, ox, oy;
var save; try { save = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { save = {}; }
save.best = save.best || 0; save.runs = save.runs || 0;
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }

var GEMS = { amethyst: { v: 3, c: C.amethyst, n: 'Amethyst' }, emerald: { v: 6, c: C.emerald, n: 'Emerald' }, ruby: { v: 12, c: C.ruby, n: 'Ruby' }, diamond: { v: 25, c: C.diamond, n: 'Diamond' } };
var RELICS = [
  { id: 'lantern', n: 'Lantern', d: '+1 dig on every map' },
  { id: 'pick', n: 'Prospector Pick', d: 'Far fewer rocks' },
  { id: 'lens', n: 'Ruby Lens', d: 'Rubies worth double' },
  { id: 'compass', n: 'Old Compass', d: 'First dig of a map is always a gem' },
  { id: 'beams', n: 'Sturdy Beams', d: 'Cave-ins cost nothing' },
  { id: 'pouch', n: 'Gem Pouch', d: '+2 on every gem found' },
  { id: 'case', n: 'Map Case', d: 'A free map every third map' },
  { id: 'drill', n: 'Diamond Drill', d: 'Diamonds twice as common' }
];
var TIERS = [{ id: 'plain', n: 'Plain map', base: 15, digs: 5, q: 0 }, { id: 'old', n: 'Old map', base: 32, digs: 6, q: 1 }, { id: 'royal', n: 'Royal map', base: 60, digs: 6, q: 2 }];
function has(id) { return run && run.relics.indexOf(id) >= 0; }

var run = null, scene = 'title', board = null, cursor = 0, buttons = [], floaters = [], time = 0, msg = '', shopRelic = null;
function newRun() {
  run = { gems: 0, found: 0, maps: [ 'plain', 'plain', 'plain' ], relics: [], done: 0, buys: 0 }; save.runs++; store(); nextMap();
}
function price(t) { return Math.round(t.base * (1 + run.buys * 0.12)); }
function roll(q) {
  var w = { rock: has('pick') ? 18 : 38, amethyst: 26 - q * 4, emerald: 17 + q * 2, ruby: 8 + q * 3, diamond: (2 + q * 1.5) * (has('drill') ? 2 : 1), relic: 4 + q, cave: 7 };
  var tot = 0, k; for (k in w) tot += w[k]; var r = Math.random() * tot; for (k in w) { r -= w[k]; if (r < 0) return k; } return 'rock';
}
function nextMap() {
  if (!run.maps.length) { endCheck(); return; }
  var tid = run.maps.shift(), T = TIERS.filter(function (t) { return t.id === tid; })[0];
  board = { tier: T, digs: T.digs + (has('lantern') ? 1 : 0), used: 0, tiles: [], first: true };
  for (var i = 0; i < N * N; i++) board.tiles.push({ item: roll(T.q), cells: new Uint8Array(CELLS * CELLS), started: false, open: false, t: 0 });
  scene = 'dig'; msg = '';
}
function tileRect(i) { return { x: GX + (i % N) * (TS + GAP), y: GY + Math.floor(i / N) * (TS + GAP), w: TS, h: TS }; }
function startTile(t) {
  if (t.started) return true; if (board.used >= board.digs) { msg = 'No digs left on this map'; return false; }
  t.started = true; board.used++;
  if (board.first && has('compass') && (t.item === 'rock' || t.item === 'cave' || t.item === 'relic')) t.item = 'emerald';
  board.first = false; return true;
}
function scratchAt(i, lx, ly, rad) {
  var t = board.tiles[i]; if (t.open || !startTile(t)) return;
  var cs = TS / CELLS, changed = false;
  for (var cy = 0; cy < CELLS; cy++) for (var cx = 0; cx < CELLS; cx++) { var mx = (cx + 0.5) * cs, my = (cy + 0.5) * cs; if ((mx - lx) * (mx - lx) + (my - ly) * (my - ly) < rad * rad && !t.cells[cy * CELLS + cx]) { t.cells[cy * CELLS + cx] = 1; changed = true; } }
  if (changed) { sfx(180 + Math.random() * 120, 0.03, 'triangle'); var n = 0; for (var k = 0; k < t.cells.length; k++) n += t.cells[k]; if (n / t.cells.length >= 0.5) reveal(i); }
}
function reveal(i) {
  var t = board.tiles[i]; if (t.open) return; t.open = true; t.t = 0; t.cells.fill(1); var r = tileRect(i), x = r.x + TS / 2, y = r.y + TS / 2;
  if (GEMS[t.item]) { var g = GEMS[t.item], v = g.v * (t.item === 'ruby' && has('lens') ? 2 : 1) + (has('pouch') ? 2 : 0); run.gems += v; run.found += v; floaters.push({ x: x, y: y - 30, s: '+' + v, c: g.c, t: 0 }); sfx(600 + g.v * 20, 0.2, 'sine'); }
  else if (t.item === 'relic') { var pool = RELICS.filter(function (r2) { return !has(r2.id); }); if (pool.length) { var rl = pool[Math.floor(Math.random() * pool.length)]; run.relics.push(rl.id); t.relic = rl; floaters.push({ x: x, y: y - 30, s: rl.n, c: C.accent, t: 0 }); if (rl.id === 'lantern') board.digs++; } else { run.gems += 15; run.found += 15; floaters.push({ x: x, y: y - 30, s: '+15', c: C.accent, t: 0 }); } sfx(880, 0.3, 'triangle'); }
  else if (t.item === 'cave') { if (!has('beams')) { board.digs = Math.max(board.used, board.digs - 1); floaters.push({ x: x, y: y - 30, s: '-1 dig', c: C.ruby, t: 0 }); } else floaters.push({ x: x, y: y - 30, s: 'Beams held', c: C.muted, t: 0 }); sfx(90, 0.3, 'sawtooth'); }
  else { floaters.push({ x: x, y: y - 30, s: 'Rock', c: C.rock, t: 0 }); sfx(120, 0.1, 'square'); }
  if (run.found > save.best) { save.best = run.found; } store();
}
function mapFinished() { if (board.used < board.digs) return false; for (var i = 0; i < board.tiles.length; i++) { var t = board.tiles[i]; if (t.started && !t.open) return false; } return true; }
function toShop() {
  run.done++; if (has('case') && run.done % 3 === 0) { run.maps.push('plain'); msg = 'Map Case: free plain map'; }
  var pool = RELICS.filter(function (r) { return !has(r.id); }); shopRelic = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null; scene = 'shop'; store();
}
function relicPrice() { return 40 + run.relics.length * 10; }
function canContinue() { if (run.maps.length) return true; return TIERS.some(function (t) { return run.gems >= price(t); }); }
function endCheck() { if (!canContinue()) { scene = 'over'; if (run.found > save.best) save.best = run.found; store(); } }
function buy(id) {
  if (id === 'relic' && shopRelic && run.gems >= relicPrice()) { run.gems -= relicPrice(); run.relics.push(shopRelic.id); shopRelic = null; sfx(880, 0.2, 'triangle'); return; }
  var t = TIERS.filter(function (x) { return x.id === id; })[0]; if (t && run.gems >= price(t)) { run.gems -= price(t); run.buys++; run.maps.push(t.id); sfx(700, 0.1, 'sine'); }
}

// ---------- audio ----------
var ac = null;
function sfx(f, d, type) { try { if (!ac) return; var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d + 0.02); } catch (e) {} }
function unlock() { try { if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); } catch (e) {} }

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function text(s, x, y, size, color, font, align) { ctx.font = size + 'px ' + (font || FT); ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
function gem(x, y, s, c) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 3 / s; ctx.strokeStyle = C.dark; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-14, -24); ctx.lineTo(14, -24); ctx.lineTo(26, -8); ctx.lineTo(0, 28); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(26, -8); ctx.moveTo(-14, -24); ctx.lineTo(-8, -8); ctx.lineTo(0, 28); ctx.lineTo(8, -8); ctx.lineTo(14, -24); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(-12, -20); ctx.lineTo(-4, -20); ctx.lineTo(-9, -11); ctx.closePath(); ctx.fill(); ctx.restore();
}
function rock(x, y) { ctx.fillStyle = C.rock; ctx.strokeStyle = C.dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 28, y + 16); ctx.lineTo(x - 22, y - 10); ctx.lineTo(x - 4, y - 20); ctx.lineTo(x + 20, y - 12); ctx.lineTo(x + 28, y + 16); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 4, y - 20); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + 20, y - 12); ctx.stroke(); }
function chest(x, y) { ctx.strokeStyle = C.dark; ctx.lineWidth = 3; ctx.fillStyle = '#9a5b2c'; rr(x - 30, y - 8, 60, 34, 4); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 30, y - 6); ctx.quadraticCurveTo(x, y - 36, x + 30, y - 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.accent; ctx.fillRect(x - 6, y - 10, 12, 16); ctx.strokeRect(x - 6, y - 10, 12, 16); }
function cave(x, y) { ctx.strokeStyle = C.dark; ctx.lineWidth = 3; ctx.fillStyle = '#6b4a35'; for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 18 + i * 12, y + 10 - (i % 2) * 10, 13, 0, 7); ctx.fill(); ctx.stroke(); } ctx.fillStyle = C.sandDark; ctx.fillRect(x - 34, y + 18, 68, 8); }
function drawItem(t, x, y) { if (GEMS[t.item]) gem(x, y, 1, GEMS[t.item].c); else if (t.item === 'relic') chest(x, y); else if (t.item === 'cave') cave(x, y); else rock(x, y); }
function drawTile(i) {
  var t = board.tiles[i], r = tileRect(i), cs = TS / CELLS;
  ctx.fillStyle = C.dark; rr(r.x + 4, r.y + 4, TS, TS, 12); ctx.fill();
  ctx.save(); rr(r.x, r.y, TS, TS, 12); ctx.clip();
  ctx.fillStyle = C.earth; ctx.fillRect(r.x, r.y, TS, TS); ctx.fillStyle = C.earthDark; for (var k = 0; k < 6; k++) ctx.fillRect(r.x + (k * 41) % TS, r.y + (k * 29 + 13) % TS, 10, 5);
  if (t.started) { var bob = t.open ? Math.sin(Math.min(1, t.t * 4) * Math.PI) * -8 : 0; drawItem(t, r.x + TS / 2, r.y + TS / 2 + bob); }
  for (var cy = 0; cy < CELLS; cy++) for (var cx = 0; cx < CELLS; cx++) { if (t.cells[cy * CELLS + cx]) continue; var px = r.x + cx * cs, py = r.y + cy * cs;
    ctx.fillStyle = (cx + cy) % 2 ? C.sand : '#e6bb68'; ctx.fillRect(px - 0.5, py - 0.5, cs + 1, cs + 1);
    ctx.fillStyle = C.sandDark; ctx.fillRect(px + ((cx * 7 + cy * 3) % 12) + 3, py + ((cx * 5 + cy * 11) % 12) + 3, 4, 4); }
  if (!t.started) { ctx.strokeStyle = C.sandDark; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(r.x + 50, r.y + 50); ctx.lineTo(r.x + 78, r.y + 78); ctx.moveTo(r.x + 78, r.y + 50); ctx.lineTo(r.x + 50, r.y + 78); ctx.stroke(); }
  ctx.restore();
  if (i === cursor && kbd) { ctx.strokeStyle = C.accent; ctx.lineWidth = 4; rr(r.x - 4, r.y - 4, TS + 8, TS + 8, 14); ctx.stroke(); }
}
function btn(id, label, x, y, w, h, primary, disabled, sub) {
  buttons.push({ id: id, x: x, y: y, w: w, h: h, disabled: disabled });
  ctx.fillStyle = C.dark; rr(x + 4, y + 4, w, h, 8); ctx.fill(); ctx.fillStyle = disabled ? C.line : primary ? C.accent : C.ink; rr(x, y, w, h, 8); ctx.fill();
  var col = disabled ? C.muted : C.dark;
  if (sub) { text(label, x + 16, y + h / 2 - 11, 18, col, FD, 'left'); text(sub, x + 16, y + h / 2 + 13, 15, col, FT, 'left'); } else text(label, x + w / 2, y + h / 2 + 1, 18, col, FD);
}
function drawHeader() {
  gem(40, 46, 0.6, C.accent); text(String(run.gems), 66, 46, 26, C.ink, FD, 'left');
  text('Found ' + run.found, 66, 80, 15, C.muted, FT, 'left');
  text('Maps left ' + run.maps.length, BW - 24, 46, 18, C.ink, FD, 'right');
  text('Best ' + save.best, BW - 24, 80, 15, C.muted, FT, 'right');
  // relic row
  var x = 26; run.relics.forEach(function (id) { var r = RELICS.filter(function (q) { return q.id === id; })[0]; ctx.font = '13px ' + FT; var w = ctx.measureText(r.n).width + 16; if (x + w > BW - 20) return; ctx.fillStyle = C.panel; rr(x, 108, w, 26, 8); ctx.fill(); text(r.n, x + w / 2, 121, 13, C.accent); x += w + 8; });
}
function drawDig() {
  drawHeader();
  ctx.fillStyle = C.map; rr(12, GY - 14, BW - 24, N * TS + (N - 1) * GAP + 28, 16); ctx.fill();
  for (var i = 0; i < N * N; i++) drawTile(i);
  var y = GY + N * (TS + GAP) + 24;
  text(board.tier.n, 26, y, 18, C.ink, FD, 'left');
  var left = board.digs - board.used; text('Digs ' + left + ' / ' + board.digs, BW - 26, y, 18, left ? C.accent : C.muted, FD, 'right');
  for (var d = 0; d < board.digs; d++) { ctx.fillStyle = d < left ? C.accent : C.line; rr(26 + d * 28, y + 24, 20, 12, 4); ctx.fill(); }
  if (mapFinished()) btn('done', 'Collect and go to camp', 26, y + 56, BW - 52, 56, true);
  else text(msg || 'Drag across a tile to scratch it', BW / 2, y + 84, 15, C.muted);
}
function drawShop() {
  drawHeader();
  text('Camp', 26, 176, 26, C.ink, FD, 'left'); if (msg) text(msg, BW - 26, 176, 15, C.accent, FT, 'right');
  var y = 210;
  TIERS.forEach(function (t) { var p = price(t); btn(t.id, t.n + '   ' + p + ' gems', 26, y, BW - 52, 72, false, run.gems < p, t.digs + ' digs' + (t.q ? ', richer ground' : '')); y += 88; });
  if (shopRelic) { btn('relic', shopRelic.n + '   ' + relicPrice() + ' gems', 26, y, BW - 52, 72, false, run.gems < relicPrice(), shopRelic.d); } y += 88;
  var any = run.maps.length > 0;
  btn('go', any ? 'Dig next map' : 'Out of maps', 26, y + 16, BW - 52, 64, true, !any);
  text('Your score is every gem found, spent or not.', BW / 2, y + 112, 13, C.muted);
}
function drawTitle() {
  text('Lucky Dig', 26, 64, 48, C.ink, FD, 'left');
  text('Scratch treasure maps, find gems, collect relics', 26, 112, 15, C.muted, FT, 'left');
  ctx.fillStyle = C.dark; rr(30, 156, BW - 52, 420, 16); ctx.fill(); ctx.fillStyle = C.map; rr(26, 152, BW - 52, 420, 16); ctx.fill();
  ctx.strokeStyle = C.line; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(70, 520); ctx.bezierCurveTo(180, 380, 300, 560, 420, 300); ctx.lineTo(500, 220); ctx.stroke(); ctx.setLineDash([]);
  var items = ['amethyst', 'rock', 'emerald', 'ruby', 'relic', 'diamond'];
  for (var i = 0; i < 6; i++) { var x = 66 + (i % 3) * 164, y = 184 + Math.floor(i / 3) * 196, s = 120, open = (i + Math.floor(time * 1.2)) % 3 === 0;
    ctx.fillStyle = C.dark; rr(x + 4, y + 4, s, s, 12); ctx.fill(); ctx.fillStyle = open ? C.earth : C.sand; rr(x, y, s, s, 12); ctx.fill();
    if (open) drawItem({ item: items[i] }, x + s / 2, y + s / 2 + Math.sin(time * 3 + i) * 4);
    else { ctx.strokeStyle = C.sandDark; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 46, y + 46); ctx.lineTo(x + 74, y + 74); ctx.moveTo(x + 74, y + 46); ctx.lineTo(x + 46, y + 74); ctx.stroke(); } }
  btn('new', 'Start a dig', 26, 604, BW - 52, 64, true);
  text('Best haul ' + save.best + ' gems', 26, 712, 18, C.ink, FD, 'left');
  var y = 756; ['Dig a few tiles on each map. Spend gems at camp', 'on new maps and relics. The run ends when you', 'have no maps and cannot afford another.'].forEach(function (s) { text(s, 26, y, 15, C.muted, FT, 'left'); y += 26; });
}
function drawOver() {
  drawHeader();
  text('Out of maps', BW / 2, 280, 40, C.ink, FD);
  text('Gems found ' + run.found, BW / 2, 350, 26, C.accent, FD);
  text(run.found >= save.best ? 'Best haul yet' : 'Best ' + save.best, BW / 2, 396, 18, C.muted);
  text('Relics ' + run.relics.length + '   Maps dug ' + run.done, BW / 2, 432, 15, C.muted);
  btn('new', 'Dig again', 150, 490, 300, 64, true);
}
var kbd = false;
function frame() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.sea; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy); buttons = [];
  if (scene === 'title') drawTitle(); else if (scene === 'dig') drawDig(); else if (scene === 'shop') drawShop(); else drawOver();
  floaters.forEach(function (f) { ctx.globalAlpha = Math.max(0, 1 - f.t); text(f.s, f.x + 2, f.y - f.t * 40 + 2, 26, C.dark, FD); text(f.s, f.x, f.y - f.t * 40, 26, f.c, FD); ctx.globalAlpha = 1; });
}
var auto = null, last = 0;
function loop(ts) {
  var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; time += dt;
  floaters.forEach(function (f) { f.t += dt; }); floaters = floaters.filter(function (f) { return f.t < 1; });
  if (board) board.tiles.forEach(function (t) { t.t += dt; });
  if (auto && scene === 'dig') { auto.k += dt * 14; var r = Math.floor(auto.k); if (r >= CELLS) auto = null; else { var cs = TS / CELLS; for (var c = 0; c <= CELLS; c++) scratchAt(auto.i, c * cs, (r + 0.5) * cs, cs * 0.8); } }
  frame(); requestAnimationFrame(loop);
}
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); sc = Math.min(W / BW, H / BH); ox = (W - BW * sc) / 2; oy = (H - BH * sc) / 2; }
function toB(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc }; }
function tileAt(p) { for (var i = 0; i < N * N; i++) { var r = tileRect(i); if (p.x >= r.x && p.x < r.x + TS && p.y >= r.y && p.y < r.y + TS) return i; } return -1; }
function act(id) {
  if (id === 'new') newRun(); else if (id === 'done') toShop(); else if (id === 'go') { msg = ''; nextMap(); } else buy(id);
  if (scene === 'shop' && !run.maps.length && !canContinue()) endCheck();
}
var dragging = false, lastP = null;
function scratchLine(a, b) { var d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 8)); for (var k = 0; k <= n; k++) { var p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }, i = tileAt(p); if (i >= 0) { var r = tileRect(i); scratchAt(i, p.x - r.x, p.y - r.y, 20); } } }
cv.addEventListener('pointerdown', function (e) { unlock(); kbd = false; var p = toB(e);
  for (var i = buttons.length - 1; i >= 0; i--) { var b = buttons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { if (!b.disabled) act(b.id); return; } }
  if (scene === 'dig') { dragging = true; lastP = p; scratchLine(p, p); try { cv.setPointerCapture(e.pointerId); } catch (er) {} } });
cv.addEventListener('pointermove', function (e) { if (!dragging) return; var p = toB(e); scratchLine(lastP, p); lastP = p; });
function up() { dragging = false; } cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('keydown', function (e) { unlock();
  if (scene === 'dig') { kbd = true; var c = cursor % N, r = Math.floor(cursor / N);
    if (e.key === 'ArrowLeft') c = (c + N - 1) % N; if (e.key === 'ArrowRight') c = (c + 1) % N; if (e.key === 'ArrowUp') r = (r + N - 1) % N; if (e.key === 'ArrowDown') r = (r + 1) % N; cursor = r * N + c;
    if (e.key === ' ' || e.key === 'Enter') { if (mapFinished()) act('done'); else if (!board.tiles[cursor].open) auto = { i: cursor, k: 0 }; } }
  else if (scene === 'shop') { if (e.key === '1') buy('plain'); if (e.key === '2') buy('old'); if (e.key === '3') buy('royal'); if (e.key === '4') buy('relic'); if ((e.key === 'Enter' || e.key === ' ') && run.maps.length) act('go'); if (!run.maps.length && !canContinue()) endCheck(); }
  else if (e.key === 'Enter' || e.key === ' ') act('new');
  if (/^(Arrow| )/.test(e.key)) e.preventDefault(); });
addEventListener('resize', resize);
resize(); requestAnimationFrame(loop);
window.__ld = { act: act, state: function () { return { scene: scene, gems: run && run.gems, maps: run && run.maps.length, used: board && board.used }; }, scratch: function (i) { auto = { i: i, k: 0 }; } };
})();
