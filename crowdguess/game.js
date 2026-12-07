/* Crowd Guess: name the answers most people gave. Questions and counts from ProtoQA (CC BY 4.0). */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var KEY = 'crowdguess.v1', PER = 5, TRIES = 3, SHOW = 6;
var Q, S, mode = 'daily', game;

function boot() {
  if (window.CG_Q) return start();
  var s = document.createElement('script'); s.src = 'questions.js'; s.onload = start; document.head.appendChild(s);
}
function loadS() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return s; } catch (e) {} return {}; }
function saveS() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- dates and the daily pick ---------- */
function dayNum(d) { return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
function dayLabel(n) { var d = new Date(n * 864e5); return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var ORDER;
function order() { // one fixed shuffle of the whole set; each day takes the next five, so nothing repeats for months
  if (ORDER) return ORDER;
  ORDER = Q.map(function (_, i) { return i; }); var r = rng(20261207);
  for (var i = ORDER.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = ORDER[i]; ORDER[i] = ORDER[j]; ORDER[j] = t; }
  return ORDER;
}
function dailyIdx(n) { var o = order(), per = Math.floor(o.length / PER), k = ((n % per) + per) % per, out = []; for (var i = 0; i < PER; i++) out.push(o[k * PER + i]); return out; }

/* ---------- matching ---------- */
var STOP = { a: 1, an: 1, the: 1, my: 1, your: 1, his: 1, her: 1, their: 1, our: 1, some: 1, to: 1, of: 1, go: 0 };
function sing(w) {
  if (w.length <= 3) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(ses|xes|zes|ches|shes|oes)$/.test(w)) return w.slice(0, -2);
  if (/[^s]s$/.test(w)) return w.slice(0, -1);
  return w;
}
function norm(s) {
  s = String(s).toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim();
  return s.split(/\s+/).filter(function (w) { return w && !STOP[w]; }).map(sing).join(' ');
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) { var prev = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return p[b.length];
}
function close(g, a) {
  if (!g || !a) return false;
  if (g === a || g.replace(/ /g, '') === a.replace(/ /g, '')) return true;
  var tol = a.length >= 8 ? 2 : a.length >= 4 ? 1 : 0;
  if (lev(g, a) <= tol) return true;
  var gw = g.split(' '), aw = a.split(' ');
  if (gw.length === 1 && g.length >= 4 && aw.some(function (w) { return w.length >= 4 && lev(w, g) <= (g.length >= 6 ? 1 : 0); })) return true;
  if (aw.length === 1 && a.length >= 4 && gw.some(function (w) { return lev(w, a) <= (a.length >= 6 ? 1 : 0); })) return true;
  return false;
}
function findAnswer(q, guess) {
  var g = norm(guess), ans = q[1].slice(0, SHOW);
  for (var i = 0; i < ans.length; i++) {
    var al = [ans[i][0]].concat(ans[i].slice(2));
    for (var k = 0; k < al.length; k++) if (close(g, norm(al[k]))) return i;
  }
  return -1;
}
function points(q, i) {
  var ans = q[1].slice(0, SHOW), tot = 0; ans.forEach(function (a) { tot += a[1]; });
  return Math.max(1, Math.round(ans[i][1] / tot * 100));
}

/* ---------- game ---------- */
function newDaily() {
  var n = dayNum(new Date());
  if (S.daily && S.daily.day === n) return S.daily;
  S.daily = { day: n, qs: dailyIdx(n), at: 0, got: [], tries: [], pts: [], done: false };
  saveS(); return S.daily;
}
function newPractice() {
  var r = Math.random, qs = [], seen = {};
  while (qs.length < PER) { var i = Math.floor(r() * Q.length); if (!seen[i]) { seen[i] = 1; qs.push(i); } }
  S.practice = { qs: qs, at: 0, got: [], tries: [], pts: [], done: false }; saveS(); return S.practice;
}
function setMode(m) {
  mode = m;
  $('mDaily').className = 'tab' + (m === 'daily' ? ' on' : ''); $('mPractice').className = 'tab' + (m === 'practice' ? ' on' : '');
  game = m === 'daily' ? newDaily() : (S.practice && !S.practice.done ? S.practice : newPractice());
  render();
}
function cur() { return Q[game.qs[game.at]]; }
function total() { return game.pts.reduce(function (a, b) { return a + (b || 0); }, 0); }
function render(flash) {
  $('foot').textContent = 'Questions from ProtoQA (CC BY 4.0)';
  if (game.done) return results();
  $('done').hidden = true; $('play').hidden = false;
  var q = cur(), got = game.got[game.at] || [], tries = game.tries[game.at] || 0, over = tries >= TRIES || got.length >= Math.min(SHOW, q[1].length);
  $('prog').textContent = (mode === 'daily' ? dayLabel(game.day) + '   ' : 'Practice   ') + 'Question ' + (game.at + 1) + ' of ' + PER;
  $('score').textContent = total() + ' points';
  $('q').textContent = q[0].replace(/\s*\?*$/, '') + '?';
  var ans = q[1].slice(0, SHOW);
  $('board').innerHTML = ans.map(function (a, i) {
    var g = got.indexOf(i) >= 0, cls = g ? 'got' + (flash === i ? '' : ' still') : over ? 'shown' : '';
    return '<li class="' + cls + '"><span class="n">' + (i + 1) + '</span><span class="a">' + (g || over ? esc(a[0]) : '') + '</span><span class="p">' + (g || over ? points(q, i) : '') + '</span></li>';
  }).join('');
  [].forEach.call(document.querySelectorAll('#board li.still'), function (li) { li.style.animation = 'none'; });
  $('form').style.display = over ? 'none' : '';
  $('after').hidden = !over;
  if (!over && window.matchMedia && matchMedia('(pointer:fine)').matches) try { $('guess').focus({ preventScroll: true }); } catch (e) {}
  $('next').textContent = game.at + 1 < PER ? 'Next question' : 'See results';
  if (!flash && flash !== 0) msg(over ? 'Round over: ' + (game.pts[game.at] || 0) + ' points.' : TRIES - tries + ' guesses left.', '');
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function msg(t, c) { $('msg').textContent = t; $('msg').className = c || ''; }
function guess(text) {
  if (game.done) return;
  text = String(text || '').trim(); if (!text) return;
  var q = cur(), got = game.got[game.at] = game.got[game.at] || [], i = findAnswer(q, text);
  if (i >= 0 && got.indexOf(i) >= 0) { msg(q[1][i][0] + ' is already on the board.', ''); $('guess').value = ''; return; }
  game.tries[game.at] = (game.tries[game.at] || 0) + 1;
  var left = TRIES - game.tries[game.at];
  if (i >= 0) { got.push(i); game.pts[game.at] = (game.pts[game.at] || 0) + points(q, i); }
  saveS();
  $('guess').value = '';
  render(i);
  if (i >= 0) msg('Number ' + (i + 1) + ': ' + q[1][i][0] + ', ' + points(q, i) + ' points.' + (left > 0 ? ' ' + left + ' left.' : ''), 'hit');
  else msg('Not on the board.' + (left > 0 ? ' ' + left + ' left.' : ''), 'miss');
  if (left <= 0) setTimeout(function () { if (cur() === q) render(); msg((i >= 0 ? 'Number ' + (i + 1) + ' to finish. ' : 'Not on the board. ') + 'Round over: ' + (game.pts[game.at] || 0) + ' points.', i >= 0 ? 'hit' : 'miss'); }, 0);
}
function next() {
  if (game.at + 1 < PER) { game.at++; saveS(); render(); return; }
  game.done = true;
  if (mode === 'daily') {
    if (S.lastDay !== game.day) {
      S.streak = S.lastDay === game.day - 1 ? (S.streak || 0) + 1 : 1;
      S.lastDay = game.day; S.played = (S.played || 0) + 1; S.best = Math.max(S.best || 0, total());
      S.maxStreak = Math.max(S.maxStreak || 0, S.streak);
    }
  } else { S.pBest = Math.max(S.pBest || 0, total()); S.pRounds = (S.pRounds || 0) + 1; }
  saveS(); render();
}
function shareText() {
  var lines = game.qs.map(function (qi, k) {
    var g = (game.got[k] || []).slice().sort(), marks = '';
    for (var t = 0; t < TRIES; t++) marks += g[t] !== undefined ? '#' + (g[t] + 1) + ' ' : '- ';
    return 'Q' + (k + 1) + '  ' + marks.trim() + '  ' + (game.pts[k] || 0);
  });
  return 'Crowd Guess, ' + dayLabel(game.day) + '\n' + total() + ' of 500 points' + (S.streak > 1 ? ', ' + S.streak + ' day streak' : '') + '\n' + lines.join('\n');
}
function results() {
  $('play').hidden = true; $('done').hidden = false;
  $('prog').textContent = mode === 'daily' ? dayLabel(game.day) : 'Practice';
  $('score').textContent = total() + ' points';
  var rows = game.qs.map(function (qi, k) { return '<div><span>' + esc(Q[qi][0]) + '</span><b>' + (game.pts[k] || 0) + '</b></div>'; }).join('');
  var h;
  if (mode === 'daily') {
    var nextIn = Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 36e5);
    h = '<h2>' + total() + ' points</h2><p class="sub">New questions in about ' + nextIn + (nextIn === 1 ? ' hour.' : ' hours.') + '</p>' +
      '<div class="stats"><div><b>' + (S.streak || 0) + '</b><span>Day streak</span></div><div><b>' + (S.best || 0) + '</b><span>Best day</span></div><div><b>' + (S.played || 0) + '</b><span>Days played</span></div></div>' +
      '<div class="rows">' + rows + '</div><textarea id="share" readonly>' + esc(shareText()) + '</textarea>' +
      '<div class="btns"><button class="primary" id="copy">Copy result</button><button class="ghost" id="toP">Practice</button></div>';
  } else {
    h = '<h2>' + total() + ' points</h2><p class="sub">Practice rounds do not change your streak.</p>' +
      '<div class="stats"><div><b>' + (S.pBest || 0) + '</b><span>Best round</span></div><div><b>' + (S.pRounds || 0) + '</b><span>Rounds</span></div><div><b>' + (S.streak || 0) + '</b><span>Day streak</span></div></div>' +
      '<div class="rows">' + rows + '</div><div class="btns"><button class="primary" id="again">Play again</button><button class="ghost" id="toD">Daily</button></div>';
  }
  $('done').innerHTML = h;
  if ($('copy')) $('copy').onclick = copy;
  if ($('toP')) $('toP').onclick = function () { setMode('practice'); };
  if ($('again')) $('again').onclick = function () { newPractice(); setMode('practice'); };
  if ($('toD')) $('toD').onclick = function () { setMode('daily'); };
}
function copy() {
  var t = shareText(), b = $('copy');
  var ok = function () { b.textContent = 'Copied'; setTimeout(function () { if (b.isConnected) b.textContent = 'Copy result'; }, 1600); };
  var fallback = function () { var ta = $('share'); ta.select(); try { if (document.execCommand('copy')) return ok(); } catch (e) {} b.textContent = 'Select the text to copy'; };
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(ok, fallback); } catch (e) {}
  fallback();
}

function start() {
  Q = window.CG_Q || [];
  S = loadS();
  $('form').addEventListener('submit', function (e) { e.preventDefault(); guess($('guess').value); });
  $('next').addEventListener('click', next);
  $('mDaily').addEventListener('click', function () { setMode('daily'); });
  $('mPractice').addEventListener('click', function () { setMode('practice'); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !$('after').hidden && document.activeElement !== $('next')) { e.preventDefault(); next(); }
  });
  setMode('daily');
}
window.CrowdGuess = { norm: norm, findAnswer: function (qi, g) { return findAnswer(Q[qi], g); } };
boot();
})();
