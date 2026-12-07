/* Reel Rogue: spin three reels to fight ten floors of monsters. All art drawn on canvas. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var cv = $('stage'), ctx = cv.getContext('2d');
var C = { bg: '#1b2130', panel: '#283146', line: '#0d1119', ink: '#eef1f6', mute: '#93a0b8', accent: '#ff7a3d',
  hp: '#e5484d', block: '#4aa3ff', heal: '#46c47a', bolt: '#ffd23f', skull: '#a98bf0', steel: '#c9d3e3', wood: '#8a5a3b' };
var KEY = 'reelrogue.v1';
var SYMS = ['blade', 'shield', 'heart', 'bolt', 'skull'];
var MULT = [0, 1, 3, 7];

/* ---------- monsters ---------- */
var MONS = [
  { name: 'Bog Slime', hp: 16, atk: [2, 4], col: '#5fbf5a', draw: 'slime' },
  { name: 'Dust Moth', hp: 20, atk: [3, 5], col: '#c9a86a', draw: 'moth' },
  { name: 'Rat Squire', hp: 26, atk: [3, 6], armor: 1, col: '#9a8b7c', draw: 'rat' },
  { name: 'Sporecap', hp: 30, atk: [4, 6], regen: 3, col: '#d0584f', draw: 'shroom' },
  { name: 'Moss Golem', hp: 42, atk: [5, 7], armor: 2, col: '#7d8a74', draw: 'golem' },
  { name: 'Cave Bat', hp: 34, atk: [5, 9], col: '#6a5a8c', draw: 'bat' },
  { name: 'Lantern Wisp', hp: 40, atk: [5, 8], curse: 1, col: '#7fd6e0', draw: 'wisp' },
  { name: 'Hollow Knight', hp: 50, atk: [6, 9], armor: 2, col: '#8e9bb0', draw: 'knight' },
  { name: 'Twin Hydra', hp: 60, atk: [6, 10], regen: 2, col: '#3fa38c', draw: 'hydra' },
  { name: 'The Reelwyrm', hp: 96, atk: [7, 10], armor: 1, big: 3, boss: 1, col: '#c2453c', draw: 'wyrm' }
];

/* ---------- charms ---------- */
var CHARMS = {
  whet: { n: 'Whetstone', d: 'Every blade deals 1 more damage.', s: 'blade' },
  blades: { n: 'Spare Blades', d: 'Adds two blades to every reel.', s: 'blade', stack: 1 },
  tower: { n: 'Tower Shield', d: 'Every shield blocks 2 more.', s: 'shield' },
  carry: { n: 'Iron Rim', d: 'Half your unused block stays for the next turn.', s: 'shield' },
  vigor: { n: 'Big Heart', d: 'Max health +8, and heal 8 now.', s: 'heart', stack: 1 },
  leech: { n: 'Leech Fang', d: 'Heal 1 for each blade you land.', s: 'heart' },
  storm: { n: 'Storm Jar', d: 'Bolts deal 2 more. Adds a bolt to every reel.', s: 'bolt' },
  ward: { n: 'Skull Ward', d: 'Skulls hit the monster for 3 instead of cursing you.', s: 'skull' },
  thin: { n: 'File Down', d: 'Removes a skull from every reel.', s: 'skull', stack: 1 },
  gear: { n: 'Loose Gear', d: 'Two nudges per turn instead of one.', s: 'bolt' },
  bell: { n: 'Echo Bell', d: 'Three of a kind counts ten times instead of seven.', s: 'heart' },
  spread: { n: 'Prism', d: 'Three different symbols add 7 damage instead of 3.', s: 'bolt' },
  thorn: { n: 'Thorn Mail', d: 'When a monster hits you, it takes 3 back.', s: 'shield' }
};

/* ---------- state ---------- */
var save = load();
var R; // run
function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return s; } catch (e) {} return { best: 0, wins: 0, runs: 0, run: null }; }
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

function newRun() {
  save.runs = (save.runs || 0) + 1;
  R = { floor: 0, hp: 30, max: 30, charms: [], strip: { blade: 5, shield: 3, heart: 2, bolt: 2, skull: 2 } };
  startFloor();
}
function has(c) { return R.charms.indexOf(c) >= 0; }
function count(c) { return R.charms.filter(function (x) { return x === c; }).length; }

var M, reels, phase, nudges, block, turn, fx = [], shake = 0, hitFlash = 0, playerFlash = 0, spinT = 0, busy = false;
function startFloor() {
  var d = MONS[R.floor];
  M = { d: d, hp: d.hp, max: d.hp, intent: 0, mod: 0, stun: false, t: 0, dead: 0 };
  reels = [mk(), mk(), mk()];
  block = 0; turn = 0; phase = 'spin';
  rollIntent();
  save.run = JSON.parse(JSON.stringify(R)); store();
  ui(); say(R.floor === 9 ? 'The Reelwyrm uncoils. Every third turn it lunges hard.' : 'A ' + d.name + ' blocks the stairs.');
}
function mk() { return { sym: pick(), off: 0, spd: 0, stopAt: 0, spinning: false, nudged: false, list: [pick(), pick(), pick()] }; }
function pick() {
  var tot = 0, k; for (k in R.strip) tot += Math.max(0, R.strip[k]);
  var r = Math.random() * tot;
  for (k in R.strip) { r -= Math.max(0, R.strip[k]); if (r < 0) return k; }
  return 'blade';
}
function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function rollIntent() {
  turn++;
  var d = M.d, a = rand(d.atk[0], d.atk[1]) + Math.floor(R.floor / 4);
  if (d.big && turn % d.big === 0) a = 16;
  M.intent = a;
}

/* ---------- flow ---------- */
function onMain() {
  if (busy) return;
  if (phase === 'spin') spinAll();
  else if (phase === 'strike') strike();
}
function spinAll() {
  phase = 'spinning'; nudges = has('gear') ? 2 : 1;
  if (M.d.curse && turn % 2 === 0) { R.strip.skull = (R.strip.skull || 0) + 1; say('The wisp slips a skull onto your reels.'); }
  reels.forEach(function (r, i) { spinReel(r, 0.55 + i * 0.28); r.nudged = false; });
  ui();
}
function spinReel(r, dur) { r.spinning = true; r.spd = 26; r.stopAt = performance.now() + dur * 1000; r.next = pick(); }
function nudge(i) {
  if (phase !== 'strike' || busy || nudges <= 0) return;
  var r = reels[i]; if (r.spinning) return;
  nudges--; r.nudged = true; phase = 'spinning'; spinReel(r, 0.45); ui();
}
function reelsDone() {
  phase = 'strike';
  var p = preview();
  say(p.text + (nudges > 0 ? ' Tap a reel to nudge it.' : ''));
  ui();
}
function tally() {
  var n = {}; SYMS.forEach(function (s) { n[s] = 0; });
  reels.forEach(function (r) { n[r.sym]++; });
  return n;
}
function preview() {
  var n = tally(), m = MULT.slice(); if (has('bell')) m[3] = 10;
  var bladeV = 3 + count('whet'), dmg = 0, pierce = 0, blk = 0, heal = 0, curse = 0, parts = [];
  if (n.blade) { dmg += Math.max(0, bladeV * m[n.blade] - (M.d.armor || 0) * n.blade); parts.push(n.blade === 3 ? 'Triple blade' : n.blade === 2 ? 'Blade pair' : 'Blade'); }
  if (n.bolt) { pierce += (2 + (has('storm') ? 2 : 0)) * m[n.bolt]; parts.push(n.bolt === 3 ? 'Triple bolt stuns' : n.bolt === 2 ? 'Bolt pair' : 'Bolt'); }
  if (n.shield) { blk += (2 + (has('tower') ? 2 : 0)) * m[n.shield]; parts.push(n.shield === 3 ? 'Wall of shields' : n.shield === 2 ? 'Shield pair' : 'Shield'); }
  if (n.heart) { heal += 2 * m[n.heart]; parts.push(n.heart === 3 ? 'Triple heart' : n.heart === 2 ? 'Heart pair' : 'Heart'); }
  if (n.skull) {
    if (has('ward')) { pierce += 3 * n.skull; parts.push('Warded skull'); }
    else { curse = 3 * n.skull * (n.skull === 3 ? 2 : 1); parts.push(n.skull === 3 ? 'Three skulls' : 'Skull'); }
  }
  var diff = n.blade + n.bolt + n.shield + n.heart === 3 && Math.max(n.blade, n.bolt, n.shield, n.heart) === 1;
  if (diff) { pierce += has('spread') ? 7 : 3; parts.push('Spread'); }
  if (has('leech')) heal += n.blade;
  var bits = [];
  if (dmg + pierce) bits.push((dmg + pierce) + ' damage');
  if (blk) bits.push(blk + ' block');
  if (heal) bits.push(heal + ' heal');
  if (curse) bits.push('monster +' + curse);
  return { dmg: dmg + pierce, blk: blk, heal: heal, curse: curse, stun: n.bolt === 3, text: parts.join(', ') + ': ' + (bits.join(', ') || 'nothing') + '.' };
}
function strike() {
  busy = true; phase = 'resolve'; ui();
  var p = preview();
  block += p.blk;
  if (p.heal) { R.hp = Math.min(R.max, R.hp + p.heal); pop('+' + p.heal, C.heal, 'player'); }
  if (p.blk) pop('+' + p.blk + ' block', C.block, 'player2');
  if (p.dmg) { M.hp -= p.dmg; hitFlash = 1; shake = 10; pop('-' + p.dmg, C.hp, 'mon'); }
  M.mod += p.curse; if (p.stun) M.stun = true;
  ui();
  setTimeout(function () {
    if (M.hp <= 0) return win();
    if (M.d.regen) { M.hp = Math.min(M.max, M.hp + M.d.regen); pop('+' + M.d.regen, C.heal, 'mon'); }
    if (M.stun) { M.stun = false; M.mod = 0; say('Stunned. The ' + M.d.name + ' loses its turn.'); }
    else {
      var a = M.intent + M.mod; M.mod = 0;
      var through = Math.max(0, a - block); block = Math.max(0, block - a);
      M.t = 1;
      if (through) { R.hp -= through; playerFlash = 1; pop('-' + through, C.hp, 'player'); }
      if (has('thorn')) { M.hp -= 3; pop('-3', C.hp, 'mon'); }
      say(through ? 'The ' + M.d.name + ' hits you for ' + through + '.' : 'Your block holds.');
    }
    block = has('carry') ? Math.floor(block / 2) : 0;
    ui();
    setTimeout(function () {
      if (R.hp <= 0) return lose();
      if (M.hp <= 0) return win();
      rollIntent(); phase = 'spin'; busy = false; ui();
    }, 450);
  }, 550);
}
function win() {
  say('The ' + M.d.name + ' is beaten.');
  M.dead = 1; busy = true;
  save.best = Math.max(save.best || 0, R.floor + 1);
  if (R.floor === 9) { save.wins = (save.wins || 0) + 1; save.run = null; store(); setTimeout(victory, 900); return; }
  R.floor++; R.hp = Math.min(R.max, R.hp + 6);
  save.run = JSON.parse(JSON.stringify(R)); store();
  setTimeout(charmPick, 800);
}
function lose() {
  busy = true; save.best = Math.max(save.best || 0, R.floor + 1); save.run = null; store();
  setTimeout(function () {
    panel('<h2>Run over</h2><p>The ' + M.d.name + ' got you on floor ' + (R.floor + 1) + '.</p>' + statsHtml() +
      '<div class="row"><button class="primary" id="again">New run</button></div>');
    $('again').onclick = function () { hide(); busy = false; newRun(); };
  }, 700);
}
function victory() {
  panel('<h2>The Reelwyrm falls</h2><p>Ten floors cleared with ' + R.charms.length + ' charms.</p>' + statsHtml() +
    '<div class="row"><button class="primary" id="again">New run</button></div>');
  $('again').onclick = function () { hide(); busy = false; newRun(); };
}
function statsHtml() {
  return '<div class="stats"><div><b>' + (save.best || 0) + '</b><span>Best floor</span></div><div><b>' + (save.wins || 0) +
    '</b><span>Wins</span></div><div><b>' + (save.runs || 0) + '</b><span>Runs</span></div></div>';
}
function charmPick() {
  var pool = Object.keys(CHARMS).filter(function (k) { return CHARMS[k].stack ? !(k === 'thin' && R.strip.skull <= 0) : !has(k); });
  var opts = [];
  while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  panel('<h2>Floor ' + (R.floor + 1) + ' next</h2><p>You rest and heal 6. Take one charm.</p><div class="picks">' +
    opts.map(function (k, i) { return '<button class="pick" data-k="' + k + '"><canvas width="96" height="96" data-s="' + CHARMS[k].s + '"></canvas><div><b>' +
      CHARMS[k].n + '</b><span>' + CHARMS[k].d + '</span></div></button>'; }).join('') + '</div>');
  [].forEach.call(document.querySelectorAll('.pick canvas'), function (c) { var x = c.getContext('2d'); drawSym(x, c.dataset.s, 48, 48, 80); });
  [].forEach.call(document.querySelectorAll('.pick'), function (b) {
    b.onclick = function () { takeCharm(b.dataset.k); hide(); busy = false; startFloor(); };
  });
}
function takeCharm(k) {
  R.charms.push(k);
  if (k === 'blades') R.strip.blade += 2;
  if (k === 'storm') R.strip.bolt += 1;
  if (k === 'thin') R.strip.skull = Math.max(0, R.strip.skull - 1);
  if (k === 'vigor') { R.max += 8; R.hp = Math.min(R.max, R.hp + 8); }
}
function panel(h) { $('panel').innerHTML = h; $('overlay').hidden = false; }
function hide() { $('overlay').hidden = true; }
function menu() {
  if (!$('overlay').hidden) return;
  panel('<h2>Reel Rogue</h2><p>Spin three reels, then strike. Matching symbols multiply: a pair is worth three, three of a kind is worth seven. ' +
    'Blades cut, bolts ignore armour, shields block the next hit, hearts heal, skulls make the monster hit harder. ' +
    'Before you strike you may nudge one reel to spin it again. Keys: Space spins and strikes, 1 2 3 nudge.</p>' + statsHtml() +
    '<div class="row"><button class="primary" id="resume">Resume</button><button class="ghost" id="restart">Start over</button></div>');
  $('resume').onclick = hide;
  $('restart').onclick = function () { hide(); busy = false; fx = []; newRun(); };
}
var lastLog = '';
function say(t) { lastLog = t; $('log').textContent = t; }
function pop(t, col, where) { fx.push({ t: t, col: col, where: where, age: 0 }); }

function ui() {
  $('floor').textContent = R.floor === 9 ? 'Boss' : 'Floor ' + (R.floor + 1) + '/10';
  $('hpfill').style.width = Math.max(0, R.hp / R.max * 100) + '%';
  $('hptext').textContent = Math.max(0, R.hp) + ' / ' + R.max;
  $('block').textContent = block + ' block'; $('block').className = block ? '' : 'zero';
  $('charms').innerHTML = R.charms.map(function (k) { return '<span class="charm">' + CHARMS[k].n + '</span>'; }).join('');
  var b = $('main');
  b.textContent = phase === 'strike' ? 'Strike' : 'Spin';
  b.disabled = busy || phase === 'spinning' || phase === 'resolve';
}

/* ---------- drawing ---------- */
var W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  var r = cv.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

function drawSym(g, s, x, y, size) {
  var k = size / 100; g.save(); g.translate(x, y); g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = C.line;
  var P = function (pts, fill) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  if (s === 'blade') {
    g.rotate(-Math.PI / 4);
    P([-9, 18, -9, -30, 0, -44, 9, -30, 9, 18], C.steel);
    g.beginPath(); g.moveTo(0, -36); g.lineTo(0, 12); g.lineWidth = 3; g.strokeStyle = '#8f9bb0'; g.stroke(); g.lineWidth = 7; g.strokeStyle = C.line;
    P([-24, 18, 24, 18, 24, 27, -24, 27], C.bolt);
    P([-6, 27, 6, 27, 6, 44, -6, 44], C.wood);
    g.beginPath(); g.arc(0, 48, 7, 0, 7); g.fillStyle = C.bolt; g.fill(); g.stroke();
  } else if (s === 'shield') {
    g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(22, -30, 36, -32); g.quadraticCurveTo(38, 18, 0, 42); g.quadraticCurveTo(-38, 18, -36, -32); g.quadraticCurveTo(-22, -30, 0, -40); g.closePath();
    g.fillStyle = C.block; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 28); g.moveTo(-24, -10); g.lineTo(24, -10); g.lineWidth = 8; g.strokeStyle = C.ink; g.stroke();
  } else if (s === 'heart') {
    g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-46, 6, -44, -36, -20, -36); g.bezierCurveTo(-8, -36, 0, -26, 0, -18); g.bezierCurveTo(0, -26, 8, -36, 20, -36); g.bezierCurveTo(44, -36, 46, 6, 0, 38); g.closePath();
    g.fillStyle = C.heal; g.fill(); g.stroke();
    g.beginPath(); g.arc(-18, -18, 7, 0, 7); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  } else if (s === 'bolt') {
    P([8, -44, -26, 6, -4, 6, -12, 44, 28, -10, 4, -10, 18, -44], C.bolt);
  } else if (s === 'skull') {
    g.beginPath(); g.moveTo(-32, 0); g.bezierCurveTo(-34, -46, 34, -46, 32, 0); g.lineTo(26, 14); g.lineTo(20, 14); g.lineTo(20, 32); g.lineTo(-20, 32); g.lineTo(-20, 14); g.lineTo(-26, 14); g.closePath();
    g.fillStyle = C.skull; g.fill(); g.stroke();
    g.fillStyle = C.line; g.beginPath(); g.ellipse(-13, -4, 9, 10, 0, 0, 7); g.ellipse(13, -4, 9, 10, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(0, 6); g.lineTo(-5, 15); g.lineTo(5, 15); g.closePath(); g.fill();
    g.lineWidth = 4; g.beginPath(); g.moveTo(-8, 22); g.lineTo(-8, 32); g.moveTo(0, 22); g.lineTo(0, 32); g.moveTo(8, 22); g.lineTo(8, 32); g.stroke();
  }
  g.restore();
}

function eye(x, y, r, look) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.line; ctx.beginPath(); ctx.arc(x + (look || 0) * r * 0.3, y + r * 0.15, r * 0.5, 0, 7); ctx.fill(); }
function shape(fn, fill) { ctx.beginPath(); fn(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }
function shade(hex, f) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; var m = function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); }; return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')'; }

var MDRAW = {
  slime: function (c, t) {
    var sq = Math.sin(t * 3) * 4;
    shape(function () { ctx.moveTo(-60, 40); ctx.bezierCurveTo(-66, -10 + sq, -30, -56 - sq, 0, -56 - sq); ctx.bezierCurveTo(30, -56 - sq, 66, -10 + sq, 60, 40); ctx.quadraticCurveTo(44, 50, 30, 40); ctx.quadraticCurveTo(14, 52, 0, 42); ctx.quadraticCurveTo(-16, 52, -30, 40); ctx.quadraticCurveTo(-46, 50, -60, 40); }, c);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-28, -28 - sq, 10, 6, -0.5, 0, 7); ctx.fill();
    eye(-18, -8, 10, 1); eye(18, -8, 10, 1);
    ctx.beginPath(); ctx.moveTo(-14, 16); ctx.quadraticCurveTo(0, 26, 14, 16); ctx.stroke();
  },
  moth: function (c, t) {
    var f = Math.sin(t * 10) * 0.25;
    [-1, 1].forEach(function (s) {
      ctx.save(); ctx.scale(s, 1); ctx.rotate(f);
      shape(function () { ctx.moveTo(6, -6); ctx.bezierCurveTo(40, -70, 90, -50, 78, -10); ctx.bezierCurveTo(70, 10, 30, 6, 6, 4); }, c);
      shape(function () { ctx.moveTo(6, 6); ctx.bezierCurveTo(50, 10, 70, 50, 40, 56); ctx.bezierCurveTo(20, 58, 10, 30, 6, 10); }, shade(c, 0.8));
      ctx.fillStyle = shade(c, 0.55); ctx.beginPath(); ctx.arc(48, -24, 10, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    shape(function () { ctx.ellipse(0, 6, 10, 34, 0, 0, 7); }, shade(c, 0.6));
    ctx.beginPath(); ctx.moveTo(-4, -26); ctx.quadraticCurveTo(-14, -50, -24, -52); ctx.moveTo(4, -26); ctx.quadraticCurveTo(14, -50, 24, -52); ctx.stroke();
    eye(-5, -18, 5); eye(5, -18, 5);
  },
  rat: function (c, t) {
    ctx.beginPath(); ctx.moveTo(30, 40); ctx.bezierCurveTo(70, 50, 80, 10, 70 + Math.sin(t * 4) * 6, -10); ctx.lineWidth = 6; ctx.strokeStyle = '#d99a9a'; ctx.stroke(); ctx.strokeStyle = C.line; ctx.lineWidth = 5;
    shape(function () { ctx.ellipse(0, 18, 38, 34, 0, 0, 7); }, c);
    shape(function () { ctx.moveTo(-34, 4); ctx.lineTo(34, 4); ctx.lineTo(28, 46); ctx.lineTo(-28, 46); }, '#b0b8c8');
    shape(function () { ctx.arc(-26, -44, 14, 0, 7); }, '#d99a9a'); shape(function () { ctx.arc(26, -44, 14, 0, 7); }, '#d99a9a');
    shape(function () { ctx.moveTo(-30, -30); ctx.quadraticCurveTo(0, -60, 30, -30); ctx.quadraticCurveTo(20, 4, 0, 6); ctx.quadraticCurveTo(-20, 4, -30, -30); }, c);
    shape(function () { ctx.arc(0, 4, 6, 0, 7); }, '#d99a9a');
    eye(-12, -24, 7); eye(12, -24, 7);
    ctx.beginPath(); ctx.moveTo(48, 50); ctx.lineTo(56, -40); ctx.lineWidth = 6; ctx.stroke(); ctx.lineWidth = 5;
    shape(function () { ctx.moveTo(56, -40); ctx.lineTo(48, -60); ctx.lineTo(64, -60); }, C.steel);
  },
  shroom: function (c, t) {
    var b = Math.sin(t * 2) * 3;
    shape(function () { ctx.moveTo(-22, 50); ctx.quadraticCurveTo(-26, 0, -18, -10); ctx.lineTo(18, -10); ctx.quadraticCurveTo(26, 0, 22, 50); }, '#efe3cc');
    shape(function () { ctx.moveTo(-70, -6 + b); ctx.bezierCurveTo(-70, -70, 70, -70, 70, -6 + b); ctx.quadraticCurveTo(0, 6, -70, -6 + b); }, c);
    ctx.fillStyle = '#f6efe2'; [[-34, -30, 9], [6, -46, 11], [36, -24, 8], [-6, -20, 6]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1] + b, p[2], 0, 7); ctx.fill(); ctx.stroke(); });
    eye(-10, 14, 6); eye(10, 14, 6);
    ctx.beginPath(); ctx.moveTo(-8, 32); ctx.lineTo(8, 32); ctx.stroke();
  },
  golem: function (c) {
    shape(function () { rrp(-56, -10, 112, 70, 12); }, c);
    shape(function () { rrp(-40, -66, 80, 56, 10); }, shade(c, 1.1));
    shape(function () { rrp(-86, -6, 30, 64, 10); }, shade(c, 0.85)); shape(function () { rrp(56, -6, 30, 64, 10); }, shade(c, 0.85));
    ctx.fillStyle = '#5c9a4a'; ctx.beginPath(); ctx.ellipse(-20, -66, 22, 8, 0, 0, 7); ctx.ellipse(18, -64, 14, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.bolt; ctx.beginPath(); ctx.rect(-26, -44, 16, 8); ctx.rect(10, -44, 16, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 14); ctx.lineTo(-10, 26); ctx.lineTo(4, 10); ctx.moveTo(20, 30); ctx.lineTo(34, 40); ctx.stroke();
  },
  bat: function (c, t) {
    var f = Math.sin(t * 9) * 0.3;
    [-1, 1].forEach(function (s) {
      ctx.save(); ctx.scale(s, 1); ctx.rotate(-f);
      shape(function () { ctx.moveTo(14, -10); ctx.lineTo(50, -40); ctx.lineTo(92, -24); ctx.quadraticCurveTo(80, 0, 84, 16); ctx.quadraticCurveTo(66, 4, 58, 20); ctx.quadraticCurveTo(44, 6, 32, 22); ctx.quadraticCurveTo(26, 8, 14, 14); }, shade(c, 0.8));
      ctx.restore();
    });
    shape(function () { ctx.ellipse(0, 4, 26, 30, 0, 0, 7); }, c);
    shape(function () { ctx.moveTo(-20, -16); ctx.lineTo(-22, -46); ctx.lineTo(-6, -24); }, c);
    shape(function () { ctx.moveTo(20, -16); ctx.lineTo(22, -46); ctx.lineTo(6, -24); }, c);
    eye(-10, -4, 7); eye(10, -4, 7);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(-4, 24); ctx.lineTo(0, 14); ctx.moveTo(8, 14); ctx.lineTo(4, 24); ctx.lineTo(0, 14); ctx.fill(); ctx.stroke();
  },
  wisp: function (c, t) {
    ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, -54); ctx.stroke();
    shape(function () { rrp(-26, -58, 52, 10, 4); }, '#6b5a48');
    shape(function () { ctx.moveTo(-30, -48); ctx.lineTo(30, -48); ctx.lineTo(36, 30); ctx.lineTo(-36, 30); }, 'rgba(127,214,224,.35)');
    var fl = Math.sin(t * 8) * 4;
    shape(function () { ctx.moveTo(0, -30 + fl); ctx.bezierCurveTo(28, -4, 20, 22, 0, 22); ctx.bezierCurveTo(-20, 22, -28, -4, 0, -30 + fl); }, c);
    shape(function () { rrp(-40, 30, 80, 14, 4); }, '#6b5a48');
    ctx.beginPath(); for (var i = -1; i <= 1; i++) { ctx.moveTo(i * 24, -48); ctx.lineTo(i * 28, 30); } ctx.stroke();
    eye(-7, 2, 5); eye(7, 2, 5);
  },
  knight: function (c, t) {
    shape(function () { ctx.moveTo(-50, 60); ctx.lineTo(-40, -6); ctx.lineTo(40, -6); ctx.lineTo(50, 60); }, shade(c, 0.85));
    shape(function () { ctx.moveTo(-34, -6); ctx.lineTo(-34, -56); ctx.quadraticCurveTo(0, -84, 34, -56); ctx.lineTo(34, -6); }, c);
    ctx.fillStyle = C.line; ctx.fillRect(-26, -40, 52, 8);
    ctx.fillStyle = C.hp; ctx.beginPath(); ctx.arc(-12, -36, 3, 0, 7); ctx.arc(12, -36, 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -8); ctx.stroke();
    shape(function () { ctx.moveTo(0, -72); ctx.quadraticCurveTo(30, -96 + Math.sin(t * 3) * 4, 46, -80); ctx.quadraticCurveTo(26, -76, 6, -66); }, C.hp);
    ctx.save(); ctx.translate(62, 0); ctx.rotate(0.15); shape(function () { rrp(-5, -80, 10, 110, 3); }, C.steel); shape(function () { rrp(-18, 26, 36, 8, 3); }, C.bolt); ctx.restore();
    ctx.save(); ctx.translate(-62, 20); shape(function () { ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.quadraticCurveTo(22, 20, 0, 36); ctx.quadraticCurveTo(-22, 20, -22, -34); }, shade(c, 0.7)); ctx.restore();
  },
  hydra: function (c, t) {
    shape(function () { ctx.ellipse(0, 36, 56, 28, 0, 0, 7); }, c);
    [-1, 1].forEach(function (s) {
      var sw = Math.sin(t * 2.5 + s) * 8;
      ctx.beginPath(); ctx.moveTo(s * 20, 20); ctx.bezierCurveTo(s * 30, -10, s * 60 + sw, -20, s * 46 + sw, -54); ctx.lineWidth = 22; ctx.strokeStyle = C.line; ctx.stroke(); ctx.lineWidth = 15; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = C.line;
      ctx.save(); ctx.translate(s * 46 + sw, -60);
      shape(function () { ctx.ellipse(0, 0, 20, 16, s * 0.3, 0, 7); }, c);
      shape(function () { ctx.moveTo(s * 10, 4); ctx.lineTo(s * 36, 10); ctx.lineTo(s * 12, 14); }, shade(c, 0.8));
      eye(s * 4, -4, 5, s);
      ctx.restore();
    });
    ctx.fillStyle = shade(c, 0.75); for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 18 - 6, 10); ctx.lineTo(i * 18, 0); ctx.lineTo(i * 18 + 6, 10); ctx.fill(); ctx.stroke(); }
  },
  wyrm: function (c, t) {
    var sw = Math.sin(t * 2) * 6;
    ctx.beginPath(); ctx.moveTo(-90, 60); ctx.bezierCurveTo(-60, 0, 60, 80, 70, 10); ctx.bezierCurveTo(76, -20, 30, -30 + sw, 10, -40);
    ctx.lineWidth = 40; ctx.strokeStyle = C.line; ctx.stroke(); ctx.lineWidth = 31; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = C.line;
    // reel-plate scales along the body
    [[-60, 36], [-20, 38], [20, 42], [56, 30]].forEach(function (p) { shape(function () { ctx.arc(p[0], p[1], 9, 0, 7); }, C.bolt); ctx.beginPath(); ctx.moveTo(p[0] - 5, p[1]); ctx.lineTo(p[0] + 5, p[1]); ctx.stroke(); });
    ctx.save(); ctx.translate(0, -48 + sw * 0.5);
    shape(function () { ctx.moveTo(-34, -10); ctx.lineTo(-50, -44); ctx.lineTo(-20, -24); }, C.bolt);
    shape(function () { ctx.moveTo(34, -10); ctx.lineTo(50, -44); ctx.lineTo(20, -24); }, C.bolt);
    shape(function () { ctx.moveTo(-36, -18); ctx.quadraticCurveTo(0, -40, 36, -18); ctx.lineTo(30, 14); ctx.lineTo(10, 30); ctx.lineTo(-10, 30); ctx.lineTo(-30, 14); }, c);
    ctx.fillStyle = C.bolt; ctx.beginPath(); ctx.moveTo(-24, -8); ctx.lineTo(-8, -2); ctx.lineTo(-22, 2); ctx.moveTo(24, -8); ctx.lineTo(8, -2); ctx.lineTo(22, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-10, 22); ctx.lineTo(-6, 34); ctx.lineTo(-2, 24); ctx.moveTo(10, 22); ctx.lineTo(6, 34); ctx.lineTo(2, 24); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
};
function rrp(x, y, w, h, r) { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

var reelRects = [], last = 0, T = 0;
function frame(now) {
  var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; T += dt;
  if (W < 2) resize();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!R) { requestAnimationFrame(frame); return; }
  // update reels
  var anySpin = false;
  reels.forEach(function (r) {
    if (!r.spinning) return; anySpin = true;
    r.off += r.spd * dt;
    while (r.off >= 1) { r.off -= 1; r.list.unshift(pick()); r.list.length = 3; }
    if (now >= r.stopAt) { r.spinning = false; r.off = 0; r.sym = r.next; r.list = [pick(), r.next, pick()]; r.bump = 1; }
  });
  if (!anySpin && phase === 'spinning') reelsDone();

  var reelH = Math.min(H * 0.36, W * 0.3, 190), stageH = H - reelH - 12;
  // monster stage
  ctx.save();
  var sx = shake ? (Math.random() - 0.5) * shake : 0; shake = Math.max(0, shake - dt * 40);
  rr(0, 0, W, stageH, 12); ctx.fillStyle = C.panel; ctx.fill();
  // floor stones
  ctx.save(); rr(0, 0, W, stageH, 12); ctx.clip();
  ctx.fillStyle = '#222a3c'; ctx.fillRect(0, stageH * 0.72, W, stageH);
  ctx.strokeStyle = C.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, stageH * 0.72); ctx.lineTo(W, stageH * 0.72);
  for (var i = 0; i < 9; i++) { var xx = (i + 0.5) * W / 8 - (i % 2) * W / 16; ctx.moveTo(xx, stageH * 0.72); ctx.lineTo(xx - 10, stageH); } ctx.stroke();
  ctx.restore();
  var sc = Math.min(stageH / 220, W / 300, 1.8), cx = W / 2 + sx, cy = stageH * 0.5;
  if (M) {
    var lunge = M.t > 0 ? Math.sin(M.t * Math.PI) * 18 : 0; M.t = Math.max(0, M.t - dt * 2.5);
    var alpha = M.dead ? Math.max(0, 1 - M.dead) : 1; if (M.dead) M.dead += dt * 1.4;
    ctx.fillStyle = 'rgba(13,17,25,.35)'; ctx.beginPath(); ctx.ellipse(cx, stageH * 0.72 + 6, 80 * sc, 12 * sc, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy + Math.sin(T * 2) * 3 + lunge * sc * 0.5); ctx.scale(sc * (1 + lunge / 200), sc * (1 + lunge / 200));
    ctx.lineWidth = 5; ctx.strokeStyle = C.line; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    MDRAW[M.d.draw](hitFlash > 0.5 ? '#ffffff' : M.d.col, T);
    ctx.restore(); hitFlash = Math.max(0, hitFlash - dt * 4);
    // name and hp
    var bw = Math.min(260, W - 32), bx = (W - bw) / 2, by = 12;
    ctx.font = '900 16px ' + getComputedStyle(document.documentElement).getPropertyValue('--display'); ctx.textAlign = 'center'; ctx.fillStyle = C.ink;
    ctx.fillText(M.d.name, W / 2, by + 14);
    rr(bx, by + 22, bw, 14, 5); ctx.fillStyle = C.line; ctx.fill();
    rr(bx + 2, by + 24, Math.max(0, (bw - 4) * M.hp / M.max), 10, 4); ctx.fillStyle = C.hp; ctx.fill();
    ctx.font = '700 13px ' + 'system-ui,sans-serif'; ctx.fillStyle = C.mute; ctx.fillText(Math.max(0, M.hp) + ' / ' + M.max + (M.d.armor ? '   armour ' + M.d.armor : '') + (M.d.regen ? '   regrows ' + M.d.regen : ''), W / 2, by + 52);
    // intent badge
    if (!M.dead) {
      var it = M.intent + M.mod, ix = W - 16, iy = stageH - 16;
      ctx.textAlign = 'right'; ctx.font = '900 20px ' + getComputedStyle(document.documentElement).getPropertyValue('--display');
      var label = M.stun ? 'Stunned' : 'Hits ' + it; var tw = ctx.measureText(label).width + 24;
      rr(ix - tw, iy - 36, tw, 36, 8); ctx.fillStyle = M.stun ? C.bolt : C.hp; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.line; ctx.stroke();
      ctx.fillStyle = C.line; ctx.fillText(label, ix - 12, iy - 11);
    }
  }
  // popups
  ctx.textAlign = 'center';
  fx = fx.filter(function (f) {
    f.age += dt; if (f.age > 1.1) return false;
    var x = f.where === 'mon' ? cx + 70 * sc : f.where === 'player2' ? 80 : 40, y = (f.where === 'mon' ? cy - 40 * sc : stageH - 30) - f.age * 50;
    ctx.globalAlpha = Math.min(1, 2 * (1.1 - f.age)); ctx.font = '900 26px ' + getComputedStyle(document.documentElement).getPropertyValue('--display');
    ctx.textAlign = f.where === 'mon' ? 'center' : 'left';
    ctx.lineWidth = 5; ctx.strokeStyle = C.line; ctx.strokeText(f.t, f.where === 'mon' ? x : 16, y); ctx.fillStyle = f.col; ctx.fillText(f.t, f.where === 'mon' ? x : 16, y);
    ctx.globalAlpha = 1; return true;
  });
  if (playerFlash > 0) { ctx.fillStyle = 'rgba(229,72,77,' + playerFlash * 0.25 + ')'; ctx.fillRect(0, 0, W, stageH); playerFlash = Math.max(0, playerFlash - dt * 3); }
  ctx.restore();

  // reels
  var gap = 10, rw = Math.min((W - gap * 2) / 3, reelH * 1.1), total = rw * 3 + gap * 2, rx0 = (W - total) / 2, ry = H - reelH;
  reelRects = [];
  reels.forEach(function (r, i) {
    var x = rx0 + i * (rw + gap);
    reelRects.push([x, ry, rw, reelH]);
    rr(x, ry + 5, rw, reelH - 5, 12); ctx.fillStyle = C.line; ctx.fill();
    rr(x, ry, rw, reelH - 5, 12); ctx.fillStyle = '#e3e8f1'; ctx.fill();
    ctx.save(); rr(x, ry, rw, reelH - 5, 12); ctx.clip();
    var cell = (reelH - 5) * 0.62, mid = ry + (reelH - 5) / 2, symS = Math.min(cell * 0.82, rw * 0.78);
    var bump = r.bump ? Math.sin(r.bump * Math.PI) * 6 : 0; if (r.bump) r.bump = Math.max(0, r.bump - dt * 5);
    for (var j = 0; j < 3; j++) {
      var yy = mid + (j - 1) * cell + r.off * cell + bump;
      ctx.globalAlpha = r.spinning ? 0.85 : (j === 1 ? 1 : 0.35);
      drawSym(ctx, r.list[j], x + rw / 2, yy, symS);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(13,17,25,.28)'; ctx.fillRect(x, ry, rw, reelH * 0.2); ctx.fillRect(x, ry + reelH * 0.78, rw, reelH * 0.22); // flat drum bands
    ctx.restore();
    rr(x, ry, rw, reelH - 5, 12); ctx.lineWidth = 4; ctx.strokeStyle = C.line; ctx.stroke();
    var canNudge = phase === 'strike' && nudges > 0 && !busy;
    if (canNudge) {
      ctx.font = '700 13px system-ui,sans-serif'; ctx.textAlign = 'center';
      rr(x + rw / 2 - 34, ry + reelH - 30, 68, 20, 6); ctx.fillStyle = C.line; ctx.fill();
      ctx.fillStyle = C.ink; ctx.fillText('Nudge ' + (i + 1), x + rw / 2, ry + reelH - 15);
    }
  });
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */
$('main').addEventListener('click', onMain);
$('menuBtn').addEventListener('click', menu);
cv.addEventListener('pointerdown', function (e) {
  var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  reelRects.forEach(function (r, i) { if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) nudge(i); });
});
document.addEventListener('keydown', function (e) {
  if (!$('overlay').hidden) {
    if (e.key === 'Escape') { var r = $('resume'); if (r) r.click(); }
    if (/^[123]$/.test(e.key)) { var p = document.querySelectorAll('.pick')[+e.key - 1]; if (p) p.click(); }
    return;
  }
  if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); onMain(); }
  else if (/^[123]$/.test(e.key)) nudge(+e.key - 1);
  else if (e.key === 'Escape' || e.key === 'm') menu();
});
window.addEventListener('resize', resize);

/* ---------- start ---------- */
resize();
if (save.run && save.run.strip) { R = save.run; R.charms = R.charms || []; startFloor(); say('Run resumed on floor ' + (R.floor + 1) + '.'); }
else newRun();
requestAnimationFrame(frame);
})();
