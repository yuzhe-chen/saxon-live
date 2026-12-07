(function () {
'use strict';
var C = { bg: '#14112b', lane: '#1f1a40', laneLine: '#2e2860', ink: '#ffffff', muted: '#a7a1d6', dark: '#0b0919', accent: '#ffd23f', l0: '#ff5c8a', l1: '#4fc3ff', l2: '#5ee08a', l3: '#ffa14a', miss: '#8a84b8' };
var LANEC = [C.l0, C.l1, C.l2, C.l3];
var FD = '"Arial Black","Arial Bold",Gadget,sans-serif', FT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var SAVE = 'beatlanes.v1';
var cv = document.getElementById('c'), ctx = cv.getContext('2d'), W, H, dpr;
var save; try { save = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { save = {}; }
save.best = save.best || {}; save.offset = save.offset || 0; save.diff = save.diff || 1;
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
var SONGS = [
  { id: 'tide', name: 'Night Tide', bpm: 112, root: 57, scale: MIN, prog: [0, 5, 2, 6], seed: 11, lead: 'triangle',
    kick: 'x...x.....x.x...', snare: '....x.......x...', hat: '..x...x...x...x.', sections: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['out', 4]] },
  { id: 'rocket', name: 'Paper Rocket', bpm: 128, root: 60, scale: MAJ, prog: [0, 4, 5, 3], seed: 23, lead: 'square',
    kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', sections: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['B', 8], ['out', 4]] },
  { id: 'engine', name: 'Glass Engine', bpm: 150, root: 62, scale: MIN, prog: [0, 3, 4, 4], seed: 37, lead: 'sawtooth',
    kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxx.', sections: [['intro', 4], ['A', 8], ['B', 8], ['A', 8], ['B', 8], ['A', 8], ['out', 4]] }
];
var DIFFS = ['Easy', 'Normal', 'Hard'];

// ---------- composition: one list of synth events and one list of chart candidates ----------
function compose(S) {
  var R = rng(S.seed), spb = 60 / S.bpm, st = spb / 4, ev = [], cand = [], step = 0;
  function deg(d, oct) { var n = S.scale.length, o = Math.floor(d / n); return S.root + 12 * (oct + o) + S.scale[((d % n) + n) % n]; }
  function motif() { var m = []; var cur = 4; for (var i = 0; i < 32; i++) { var p = i % 4 === 0 ? 0.75 : i % 2 === 0 ? 0.45 : 0.18; if (R() < p) { cur += Math.round((R() - 0.5) * 4); cur = Math.max(0, Math.min(9, cur)); m.push({ s: i, d: cur, len: R() < 0.3 ? 4 : 2 }); } } return m; }
  var motifs = { A: motif(), B: motif() };
  var bar = 0;
  S.sections.forEach(function (sec) {
    var name = sec[0], nb = sec[1];
    for (var b = 0; b < nb; b++, bar++) {
      var chord = S.prog[bar % 4], t0 = bar * 16 * st;
      // pad + bass
      [0, 2, 4].forEach(function (k) { ev.push({ t: t0, k: 'pad', f: deg(chord + k, 0), d: 16 * st, v: name === 'intro' || name === 'out' ? 0.5 : 1 }); });
      for (var s = 0; s < 16; s++) {
        var t = t0 + s * st, gstep = bar * 16 + s;
        var full = name !== 'intro' && name !== 'out';
        if (S.kick[s] === 'x') { ev.push({ t: t, k: 'kick' }); cand.push({ t: t, step: gstep, src: 'kick', pri: 2 }); }
        if (S.snare[s] === 'x' && (full || b >= 2)) { ev.push({ t: t, k: 'snare' }); cand.push({ t: t, step: gstep, src: 'snare', pri: 2 }); }
        if (S.hat[s] === 'x' && full) { ev.push({ t: t, k: 'hat' }); cand.push({ t: t, step: gstep, src: 'hat', pri: 1 }); }
        if (s % 4 === 0 || (full && s % 4 === 3 && R() < 0.4)) ev.push({ t: t, k: 'bass', f: deg(chord, -2) + (s === 8 && R() < 0.5 ? 7 : 0), d: st * 2 });
      }
      if (name === 'A' || name === 'B') {
        var m = motifs[name], half = (b % 2) * 16, shift = name === 'B' && b % 4 >= 2 ? 2 : 0;
        m.forEach(function (n) { if (n.s < half || n.s >= half + 16) return; var s2 = n.s - half, t = t0 + s2 * st;
          var f = deg(n.d + shift + chord % 2, 0); ev.push({ t: t, k: 'lead', f: f, d: n.len * st }); cand.push({ t: t, step: bar * 16 + s2, src: 'lead', pri: 3, d: n.d + shift }); });
      }
    }
  });
  return { ev: ev.sort(function (a, b) { return a.t - b.t; }), cand: cand, len: bar * 16 * st, st: st, bars: bar };
}
function chart(song, comp, diff) {
  var R = rng(song.seed * 7 + diff), by = {}, notes = [], kickLane = 0;
  comp.cand.forEach(function (c) { (by[c.step] = by[c.step] || []).push(c); });
  var steps = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
  var lastT = [-1, -1, -1, -1], minGap = [0.42, 0.22, 0.11][diff] * (comp.st * 4) / 0.5 * 0.5, prevLane = -1;
  steps.forEach(function (s) {
    var inBar = s % 16;
    if (diff === 0 && inBar % 4 !== 0) return; if (diff === 1 && inBar % 2 !== 0) return;
    var list = by[s].sort(function (a, b) { return b.pri - a.pri; }), c = list[0];
    if (diff < 2 && c.src === 'hat') return; if (diff === 2 && c.src === 'hat' && R() < 0.5) return;
    var lane;
    if (c.src === 'lead') lane = ((c.d % 4) + 4) % 4; else if (c.src === 'kick') { lane = kickLane ? 3 : 0; kickLane ^= 1; } else if (c.src === 'snare') lane = R() < 0.5 ? 1 : 2; else lane = Math.floor(R() * 4);
    if (lane === prevLane && diff === 0) lane = (lane + 1) % 4;
    if (c.t - lastT[lane] < minGap) { lane = (lane + 2) % 4; if (c.t - lastT[lane] < minGap) return; }
    notes.push({ t: c.t, lane: lane }); lastT[lane] = c.t; prevLane = lane;
    if (diff === 2 && inBar === 0 && list.length > 1) { var l2 = (lane + 2) % 4; if (c.t - lastT[l2] >= minGap) { notes.push({ t: c.t, lane: l2 }); lastT[l2] = c.t; } }
  });
  return notes;
}

// ---------- audio ----------
var ac = null, master = null, noise = null;
function ensureAudio() {
  try { if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state === 'suspended') ac.resume(); } catch (e) {}
}
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function play(e, t, song) {
  var o, g, n, f;
  if (e.k === 'kick') { o = ac.createOscillator(); g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); env(g, t, 0.002, 0.9, 0.3); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32); }
  else if (e.k === 'snare' || e.k === 'hat') { n = ac.createBufferSource(); n.buffer = noise; f = ac.createBiquadFilter(); f.type = e.k === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = e.k === 'hat' ? 7000 : 1800; g = ac.createGain(); env(g, t, 0.001, e.k === 'hat' ? 0.18 : 0.5, e.k === 'hat' ? 0.05 : 0.18); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.2);
    if (e.k === 'snare') { o = ac.createOscillator(); var g2 = ac.createGain(); o.frequency.value = 190; env(g2, t, 0.001, 0.25, 0.1); o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.12); } }
  else if (e.k === 'bass') { o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(e.f); f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; g = ac.createGain(); env(g, t, 0.005, 0.32, e.d); o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + e.d + 0.05); }
  else if (e.k === 'lead') { o = ac.createOscillator(); o.type = song.lead; o.frequency.value = mtof(e.f); f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; g = ac.createGain(); env(g, t, 0.01, song.lead === 'triangle' ? 0.32 : 0.13, e.d * 1.1); o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + e.d * 1.1 + 0.05); }
  else if (e.k === 'pad') { o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(e.f); g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * e.v, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + e.d); o.connect(g); g.connect(master); o.start(t); o.stop(t + e.d + 0.05); }
}
function tick() { if (!game || !ac) return; var horizon = ac.currentTime + 0.25; while (game.evi < game.comp.ev.length && game.t0 + game.comp.ev[game.evi].t < horizon) { var e = game.comp.ev[game.evi++]; play(e, Math.max(ac.currentTime, game.t0 + e.t), game.song); } }
setInterval(tick, 30);

// ---------- game ----------
var scene = 'menu', sel = 0, diff = save.diff, game = null, buttons = [], time = 0, laneFlash = [0, 0, 0, 0], held = [false, false, false, false];
var WIN = [0.045, 0.09, 0.135], JW = [1, 0.7, 0.4], JN = ['Perfect', 'Great', 'Good'], JC = [C.accent, C.l2, C.l1], JP = [300, 200, 100];
function songTime() { if (!game) return 0; if (ac) return ac.currentTime - game.t0 - (save.offset / 1000) - (ac.outputLatency || 0); return (performance.now() / 1000) - game.wall; }
function startSong(i) {
  ensureAudio(); var S = SONGS[i], comp = compose(S); var notes = chart(S, comp, diff).map(function (n) { return { t: n.t, lane: n.lane, hit: -1, done: false }; });
  game = { song: S, comp: comp, notes: notes, t0: (ac ? ac.currentTime : 0) + 1.6, wall: performance.now() / 1000 + 1.6, evi: 0, score: 0, combo: 0, maxCombo: 0, counts: [0, 0, 0, 0], judge: null, idx: 0, sidx: i, d: diff };
  scene = 'play';
}
function hit(lane) {
  laneFlash[lane] = 1; if (scene !== 'play') return; var t = songTime(), best = null, bd = 1;
  for (var i = game.idx; i < game.notes.length; i++) { var n = game.notes[i]; if (n.t - t > WIN[2]) break; if (n.done || n.lane !== lane) continue; var d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } }
  if (!best || bd > WIN[2]) return;
  var j = bd <= WIN[0] ? 0 : bd <= WIN[1] ? 1 : 2; best.done = true; best.hit = j; game.counts[j]++; game.combo++; game.maxCombo = Math.max(game.maxCombo, game.combo);
  game.score += JP[j] + Math.min(game.combo, 100) * 2; game.judge = { j: j, t: 0, late: t > best.t };
}
function accuracy() { var tot = 0, n = 0; game.notes.forEach(function (x) { if (x.done) { n++; tot += x.hit >= 0 ? JW[x.hit] : 0; } }); return n ? tot / n : 1; }
function grade(a) { return a >= 0.95 ? 'S' : a >= 0.9 ? 'A' : a >= 0.8 ? 'B' : a >= 0.7 ? 'C' : 'D'; }
function update(dt) {
  time += dt; for (var i = 0; i < 4; i++) laneFlash[i] = Math.max(held[i] ? 0.6 : 0, laneFlash[i] - dt * 5);
  if (scene !== 'play') return; var t = songTime();
  if (game.judge) game.judge.t += dt;
  while (game.idx < game.notes.length && game.notes[game.idx].done) game.idx++;
  for (var k = game.idx; k < game.notes.length; k++) { var n = game.notes[k]; if (n.t > t) break; if (!n.done && t - n.t > WIN[2]) { n.done = true; n.hit = -1; game.counts[3]++; game.combo = 0; game.judge = { j: 3, t: 0 }; } }
  if (t > game.comp.len + 1.5) finish();
}
function finish() {
  var a = accuracy(), key = game.song.id + '-' + game.d, b = save.best[key], nb = !b || game.score > b.s;
  if (nb) save.best[key] = { s: game.score, a: Math.round(a * 1000) / 10, g: grade(a) }; store();
  game.result = { a: a, nb: nb }; scene = 'result';
}

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function text(s, x, y, size, color, font, align) { ctx.font = size + 'px ' + (font || FT); ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
var ROT = [-Math.PI / 2, Math.PI, 0, Math.PI / 2]; // left, down, up, right (arrow drawn pointing up)
function arrow(x, y, s, lane, fill, outline) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ROT[lane]);
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(s * 0.42, 0); ctx.lineTo(s * 0.42, s); ctx.lineTo(-s * 0.42, s); ctx.lineTo(-s * 0.42, 0); ctx.lineTo(-s, 0); ctx.closePath();
  if (fill) { ctx.fillStyle = C.dark; ctx.save(); ctx.translate(3, 4); ctx.fill(); ctx.restore(); ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = outline || C.dark; ctx.stroke(); ctx.restore();
}
function field() { var fw = Math.min(W - 32, 440), lw = fw / 4, fx = (W - fw) / 2, rec = H - Math.max(90, Math.min(140, H * 0.16)); return { fw: fw, lw: lw, fx: fx, rec: rec, s: Math.min(lw * 0.36, 34) }; }
function drawPlay() {
  var F = field(), t = songTime(), speed = Math.max(420, H * 0.75);
  for (var l = 0; l < 4; l++) { var x = F.fx + l * F.lw; ctx.fillStyle = l % 2 ? C.lane : '#1b1739'; ctx.fillRect(x, 0, F.lw, H); if (laneFlash[l] > 0) { ctx.globalAlpha = laneFlash[l] * 0.25; ctx.fillStyle = LANEC[l]; ctx.fillRect(x, 0, F.lw, H); ctx.globalAlpha = 1; } }
  ctx.strokeStyle = C.laneLine; ctx.lineWidth = 2; for (l = 0; l <= 4; l++) { ctx.beginPath(); ctx.moveTo(F.fx + l * F.lw, 0); ctx.lineTo(F.fx + l * F.lw, H); ctx.stroke(); }
  // beat lines
  var beat = 60 / game.song.bpm; for (var b = Math.ceil(t / beat); b < t / beat + 8; b++) { var y = F.rec - (b * beat - t) * speed; if (y < 0) break; ctx.fillStyle = b % 4 === 0 ? C.laneLine : 'rgba(46,40,96,0.5)'; ctx.fillRect(F.fx, y - 1, F.fw, b % 4 === 0 ? 3 : 1); }
  for (l = 0; l < 4; l++) arrow(F.fx + (l + 0.5) * F.lw, F.rec, F.s, l, laneFlash[l] > 0.3 ? LANEC[l] : null, laneFlash[l] > 0.3 ? C.dark : C.muted);
  for (var i = game.idx; i < game.notes.length; i++) { var n = game.notes[i]; var y2 = F.rec - (n.t - t) * speed; if (y2 < -50) break; if (n.done && n.hit >= 0) continue; ctx.globalAlpha = n.done ? 0.35 : 1; arrow(F.fx + (n.lane + 0.5) * F.lw, y2, F.s, n.lane, n.done ? C.miss : LANEC[n.lane]); ctx.globalAlpha = 1; }
  // hud
  ctx.fillStyle = C.dark; ctx.fillRect(0, 0, W, 6); ctx.fillStyle = C.accent; ctx.fillRect(0, 0, W * Math.max(0, Math.min(1, t / game.comp.len)), 6);
  var sideL = F.fx > 180; var hx = sideL ? F.fx - 24 : 16, align = sideL ? 'right' : 'left';
  if (!sideL) { ctx.fillStyle = C.dark; ctx.fillRect(0, 6, W, 82); }
  text(String(game.score), sideL ? hx : 16, 36, 26, C.ink, FD, align);
  text(Math.round(accuracy() * 1000) / 10 + '%', sideL ? hx : 16, 66, 16, C.muted, FD, align);
  text(game.song.name, sideL ? F.fx + F.fw + 24 : W - 16, 36, 16, C.ink, FD, sideL ? 'left' : 'right');
  text(DIFFS[game.d], sideL ? F.fx + F.fw + 24 : W - 16, 62, 16, C.muted, FT, sideL ? 'left' : 'right');
  if (game.combo >= 4) text(game.combo + ' combo', W / 2, H * 0.32, 26, C.ink, FD);
  if (game.judge && game.judge.t < 0.5) { var j = game.judge.j; text(j === 3 ? 'Miss' : JN[j], W / 2, H * 0.4, 26, j === 3 ? C.miss : JC[j], FD); }
  if (t < 0) text('Get ready', W / 2, H * 0.4, 26, C.ink, FD);
}
function btn(id, label, x, y, w, h, primary, sel2, sub, sub2) {
  buttons.push({ id: id, x: x, y: y, w: w, h: h });
  ctx.fillStyle = C.dark; rr(x + 4, y + 4, w, h, 8); ctx.fill(); ctx.fillStyle = primary ? C.accent : sel2 ? C.ink : C.lane; rr(x, y, w, h, 8); ctx.fill();
  var col = primary || sel2 ? C.dark : C.ink;
  if (sub) { text(label, x + 16, y + h / 2 - 11, 20, col, FD, 'left'); text(sub, x + 16, y + h / 2 + 14, 13, primary || sel2 ? C.dark : C.muted, FT, 'left'); if (sub2) text(sub2, x + w - 16, y + h / 2, 26, col, FD, 'right'); }
  else text(label, x + w / 2, y + h / 2 + 1, 20, col, FD);
}
function drawMenu() {
  var cw = Math.min(W - 32, 520), x = (W - cw) / 2, y = Math.max(24, (H - 560) / 2);
  // focal: four drawn lane arrows bouncing to the beat
  var by = y + 40; for (var l = 0; l < 4; l++) arrow(W / 2 + (l - 1.5) * 64, by + Math.abs(Math.sin(time * 3.5 + l * 0.8)) * -10, 24, l, LANEC[l]);
  text('Beat Lanes', W / 2, y + 108, 40, C.ink, FD);
  y += 148;
  for (var i = 0; i < 3; i++) { var d = DIFFS[i]; buttons.push({ id: 'd' + i, x: x + i * (cw / 3), y: y, w: cw / 3 - 8, h: 44 }); ctx.fillStyle = C.dark; rr(x + i * (cw / 3) + 3, y + 3, cw / 3 - 8, 44, 8); ctx.fill(); ctx.fillStyle = diff === i ? C.ink : C.lane; rr(x + i * (cw / 3), y, cw / 3 - 8, 44, 8); ctx.fill(); text(d, x + i * (cw / 3) + (cw / 3 - 8) / 2, y + 23, 16, diff === i ? C.dark : C.ink, FD); }
  y += 64;
  SONGS.forEach(function (S, k) { var b = save.best[S.id + '-' + diff]; var len = Math.round(S.sections.reduce(function (a, s) { return a + s[1]; }, 0) * 4 * 60 / S.bpm);
    btn('s' + k, S.name, x, y, cw, 76, false, k === sel, S.bpm + ' bpm, ' + len + ' s' + (b ? ', best ' + b.s + ' (' + b.a + '%)' : ''), b ? b.g : ''); y += 92; });
  btn('play', 'Play', x, y + 4, cw, 60, true);
  y += 88; text('Keys: arrows or D F J K. Tap the lanes on touch.', W / 2, y, 13, C.muted);
  text('Timing offset ' + save.offset + ' ms   [ and ] to adjust', W / 2, y + 24, 13, C.muted);
}
function drawResult() {
  var cw = Math.min(W - 32, 460), x = (W - cw) / 2, y = Math.max(24, (H - 520) / 2), a = game.result.a;
  text(grade(a), W / 2, y + 60, 96, LANEC[Math.min(3, 'SABCD'.indexOf(grade(a)))], FD);
  text(game.song.name + '   ' + DIFFS[game.d], W / 2, y + 140, 20, C.ink, FD);
  text(String(game.score), W / 2, y + 190, 40, C.ink, FD);
  text('Accuracy ' + Math.round(a * 1000) / 10 + '%   Max combo ' + game.maxCombo, W / 2, y + 236, 16, C.muted);
  var labels = ['Perfect', 'Great', 'Good', 'Miss'], cols = [C.accent, C.l2, C.l1, C.miss];
  for (var i = 0; i < 4; i++) { text(labels[i], x + (i + 0.5) * cw / 4, y + 280, 13, cols[i], FT); text(String(game.counts[i]), x + (i + 0.5) * cw / 4, y + 306, 20, C.ink, FD); }
  if (game.result.nb) text('New best', W / 2, y + 348, 16, C.accent, FD);
  btn('retry', 'Play again', x, y + 380, cw / 2 - 8, 60, true); btn('menu', 'Songs', x + cw / 2 + 8, y + 380, cw / 2 - 8, 60);
}
function frame() { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); buttons = []; if (scene === 'menu') drawMenu(); else if (scene === 'play') drawPlay(); else drawResult(); }
var last = 0; function loop(ts) { var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; update(dt); frame(); requestAnimationFrame(loop); }
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
function act(id) {
  if (id[0] === 'd' && id.length === 2) { diff = +id[1]; save.diff = diff; store(); }
  else if (id[0] === 's' && id.length === 2) { if (sel === +id[1]) startSong(sel); else sel = +id[1]; }
  else if (id === 'play') startSong(sel); else if (id === 'retry') startSong(game.sidx); else if (id === 'menu') { scene = 'menu'; game = null; }
}
var KEYS = { ArrowLeft: 0, d: 0, D: 0, ArrowDown: 1, f: 1, F: 1, ArrowUp: 2, j: 2, J: 2, ArrowRight: 3, k: 3, K: 3 };
addEventListener('keydown', function (e) { ensureAudio(); var l = KEYS[e.key];
  if (scene === 'play') { if (l !== undefined && !e.repeat) { held[l] = true; hit(l); } if (e.key === 'Escape') { scene = 'menu'; game = null; } }
  else if (scene === 'menu') { if (e.key === 'ArrowUp') sel = (sel + 2) % 3; if (e.key === 'ArrowDown') sel = (sel + 1) % 3; if (e.key === 'ArrowLeft') act('d' + Math.max(0, diff - 1)); if (e.key === 'ArrowRight') act('d' + Math.min(2, diff + 1)); if (e.key === 'Enter' || e.key === ' ') startSong(sel);
    if (e.key === '[') { save.offset -= 10; store(); } if (e.key === ']') { save.offset += 10; store(); } }
  else if (e.key === 'Enter' || e.key === ' ') act('retry'); else if (e.key === 'Escape') act('menu');
  if (/^(Arrow| )/.test(e.key)) e.preventDefault(); });
addEventListener('keyup', function (e) { var l = KEYS[e.key]; if (l !== undefined) held[l] = false; });
var ptrLane = {};
cv.addEventListener('pointerdown', function (e) { ensureAudio(); var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (scene === 'play') { var F = field(), l = Math.floor((x - F.fx) / F.lw); if (l >= 0 && l < 4) { ptrLane[e.pointerId] = l; held[l] = true; hit(l); } return; }
  for (var i = buttons.length - 1; i >= 0; i--) { var b = buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { act(b.id); return; } } });
function rel(e) { var l = ptrLane[e.pointerId]; if (l !== undefined) { held[l] = false; delete ptrLane[e.pointerId]; } }
cv.addEventListener('pointerup', rel); cv.addEventListener('pointercancel', rel);
document.addEventListener('visibilitychange', function () { if (document.hidden && scene === 'play') { scene = 'menu'; game = null; } });
addEventListener('resize', resize);
resize(); requestAnimationFrame(loop);
window.__bl = { start: function (i, d) { diff = d; startSong(i); }, t: songTime, hit: hit, game: function () { return game; }, scene: function () { return scene; }, songs: SONGS, compose: compose, chart: chart };
})();
