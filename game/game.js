/* Mistletoe Market — game logic.
 *
 * Two canvases show the same painted scene; the right one carries the
 * differences declared in scenes.js. Clicking either picture at a difference
 * rings it on BOTH. Keyboard players move one shared aiming ring with the
 * arrow keys and confirm with Enter/Space. All sound is synthesised with
 * WebAudio — no audio files, no network, no libraries.
 */
'use strict';

const $ = (id) => document.getElementById(id);
const boardA = $('boardA'), boardB = $('boardB');
const ctxA = boardA.getContext('2d'), ctxB = boardB.getContext('2d');
const W = 600, H = 440;

const state = {
  level: 0,            // index into LEVELS
  found: new Set(),    // indices of differences found this level
  score: 0,            // total across the run
  levelScore: 0,
  streak: 0, bestStreak: 0,
  mistakes: 0, hintsLeft: 3, hintsUsed: 0,
  timeLeft: 0, timeTotal: 0, elapsed: 0,
  phase: 'playing',    // playing | paused | levelDone | timeUp | finished
  completed: new Set(),
  stars: {},           // level index -> 1..3
  aim: { x: 300, y: 220, visible: false },
  hintMark: null,      // {x, y, until}
  wrongMarks: [],      // {x, y, side, until}
  floaters: [],        // {x, y, text, colour, until}
  soundOn: true,
  lastTickSecond: -1,
};

/* ---------------- WebAudio synth ---------------- */
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, start, dur, type, gain, slideTo) {
  if (!state.soundOn) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.16, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
const sfx = {
  found(streak) {
    const base = 660 + Math.min(streak, 6) * 60;
    tone(base, 0, 0.16, 'sine', 0.18);
    tone(base * 1.335, 0.07, 0.2, 'sine', 0.18);
    tone(base * 2, 0.14, 0.26, 'triangle', 0.12);
  },
  wrong() { tone(180, 0, 0.22, 'sawtooth', 0.10, 110); tone(120, 0.02, 0.24, 'square', 0.05, 84); },
  hint() { tone(1180, 0, 0.14, 'sine', 0.12); tone(1560, 0.1, 0.22, 'sine', 0.12); },
  tick() { tone(980, 0, 0.07, 'square', 0.05); },
  levelDone() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.34, 'triangle', 0.16)); },
  timeUp() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.36, 'triangle', 0.15)); },
  click() { tone(740, 0, 0.06, 'triangle', 0.07); },
};

/* ---------------- painting ---------------- */
function paintBoard(ctx, side) {
  const level = LEVELS[state.level];
  ctx.clearRect(0, 0, W, H);
  level.paint(ctx, (base, alt) => (side === 0 ? base : alt));
  /* rings on found differences — identical on both pictures */
  for (const i of state.found) {
    const d = level.diffs[i];
    ring(ctx, d.x, d.y, Math.max(26, d.r * 0.82), '#2e7d4f', '#a8d86e');
  }
  /* hint pulse */
  if (state.hintMark && performance.now() < state.hintMark.until) {
    const t = 1 - (state.hintMark.until - performance.now()) / 1600;
    const r = 30 + Math.sin(t * Math.PI * 4) * 7;
    ring(ctx, state.hintMark.x, state.hintMark.y, r, '#f2a81e', '#ffe9b8');
  }
  /* wrong-click crosses (only on the picture that was clicked) */
  const now = performance.now();
  for (const m of state.wrongMarks) {
    if (m.side !== side || now > m.until) continue;
    const a = Math.min(1, (m.until - now) / 350);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#e53935'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - 17, m.y - 17); ctx.lineTo(m.x + 17, m.y + 17);
    ctx.moveTo(m.x + 17, m.y - 17); ctx.lineTo(m.x - 17, m.y + 17);
    ctx.stroke();
    ctx.restore();
  }
  /* floating score text */
  for (const f of state.floaters) {
    if (now > f.until) continue;
    const t = 1 - (f.until - now) / 1100;
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.font = '800 25px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,30,20,0.75)';
    const y = f.y - t * 44;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, y);
    ctx.restore();
  }
  /* keyboard aiming ring, mirrored on both pictures */
  if (state.aim.visible && state.phase === 'playing') {
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(state.aim.x, state.aim.y, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#17301f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(state.aim.x, state.aim.y, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.arc(state.aim.x, state.aim.y, 3.6, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of [[0, -38], [0, 38], [-38, 0], [38, 0]]) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(state.aim.x + dx * 0.82, state.aim.y + dy * 0.82);
      ctx.lineTo(state.aim.x + dx, state.aim.y + dy);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(10, 26, 18, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff8e1';
    ctx.font = '800 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('❚❚  PAUSED', W / 2, H / 2 - 16);
    ctx.font = '600 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('Press P or the Pause button to keep looking', W / 2, H / 2 + 26);
  }
}
function ring(ctx, x, y, r, dark, light) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 9; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = dark; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - r, 9, 0, Math.PI * 2);
  ctx.fillStyle = light; ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#17301f'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 4, y - r); ctx.lineTo(x - 1, y - r + 3.4); ctx.lineTo(x + 4.6, y - r - 3.6);
  ctx.stroke();
  ctx.restore();
}
function paint() { paintBoard(ctxA, 0); paintBoard(ctxB, 1); }

/* ---------------- HUD ---------------- */
function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function syncHud() {
  const level = LEVELS[state.level];
  const remaining = level.diffs.length - state.found.size;
  $('levelKicker').textContent = 'LEVEL ' + (state.level + 1) + ' OF ' + LEVELS.length;
  $('levelName').textContent = level.name;
  $('remainingNum').textContent = remaining;
  $('remainingLabel').innerHTML = remaining === 1
    ? 'difference<br>still to find' : 'differences<br>still to find';
  $('scoreVal').textContent = state.score;
  $('streakVal').textContent = '×' + state.streak;
  $('foundVal').textContent = state.found.size + ' / ' + level.diffs.length;
  $('hintVal').textContent = '● '.repeat(state.hintsLeft).trim() || '—';
  $('timeVal').textContent = fmtTime(state.timeLeft);
  const bar = $('timeBar');
  bar.style.width = (state.timeTotal ? (state.timeLeft / state.timeTotal) * 100 : 0) + '%';
  bar.classList.toggle('low', state.timeLeft <= 15);
  $('hintBtn').disabled = state.hintsLeft <= 0 || state.phase !== 'playing';
  $('pauseBtn').innerHTML = state.phase === 'paused' ? 'Resume <kbd>P</kbd>' : 'Pause <kbd>P</kbd>';
  document.querySelectorAll('#levelNav button').forEach((b, i) => {
    b.classList.toggle('current', i === state.level);
    b.classList.toggle('done', state.completed.has(i));
  });
}
function say(msg) { $('message').textContent = msg; }

/* ---------------- level flow ---------------- */
function startLevel(index, keepScore) {
  state.level = index;
  const level = LEVELS[index];
  state.found = new Set();
  state.streak = 0;
  state.mistakes = 0;
  state.hintsLeft = 3;
  state.levelScore = 0;
  state.timeTotal = level.seconds;
  state.timeLeft = level.seconds;
  state.elapsed = 0;
  state.phase = 'playing';
  state.hintMark = null;
  state.aim.visible = false;
  state.wrongMarks = [];
  state.floaters = [];
  state.lastTickSecond = -1;
  if (!keepScore) { state.score = 0; state.completed = new Set(); state.stars = {}; state.hintsUsed = 0; state.bestStreak = 0; }
  $('overlay').hidden = true;
  say('Level ' + (index + 1) + ': ' + level.name + ' — find all ' + level.diffs.length + ' differences!');
  syncHud(); paint();
}
function starsFor() {
  const timeRatio = state.timeLeft / state.timeTotal;
  if (state.mistakes === 0 && timeRatio > 0.32) return 3;
  if (state.mistakes <= 2 && timeRatio > 0.14) return 2;
  return 1;
}
function showOverlay(kicker, title, stars, text, stats, primaryLabel, onPrimary, secondaryLabel, onSecondary) {
  $('overlayKicker').textContent = kicker;
  $('overlayTitle').textContent = title;
  $('overlayStars').innerHTML = stars
    ? '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span>' : '';
  $('overlayText').textContent = text;
  $('overlayStats').innerHTML = stats
    .map(([label, value]) => '<div><span>' + label + '</span><strong>' + value + '</strong></div>')
    .join('');
  const primary = $('overlayPrimary'), secondary = $('overlaySecondary');
  primary.textContent = primaryLabel;
  primary.onclick = () => { sfx.click(); onPrimary(); };
  secondary.textContent = secondaryLabel;
  secondary.onclick = () => { sfx.click(); onSecondary(); };
  $('overlay').hidden = false;
  primary.focus();
}
function finishLevel() {
  const level = LEVELS[state.level];
  const timeBonus = Math.round(state.timeLeft) * 5;
  state.score += timeBonus;
  state.levelScore += timeBonus;
  state.phase = 'levelDone';
  state.completed.add(state.level);
  const stars = starsFor();
  state.stars[state.level] = Math.max(state.stars[state.level] || 0, stars);
  sfx.levelDone();
  syncHud(); paint();
  const isLast = state.level === LEVELS.length - 1;
  const praise = ['Well spotted!', 'Sharp eyes!', 'Market master!', 'Nothing gets past you!'][state.level % 4];
  if (isLast) {
    state.phase = 'finished';
    const totalStars = Object.values(state.stars).reduce((a, b) => a + b, 0);
    showOverlay('ALL ' + LEVELS.length + ' LEVELS COMPLETE', 'Village champion!', Math.min(3, Math.round(totalStars / LEVELS.length)),
      'You found every difference in the Christmas village. Final score ' + state.score + ' with a best streak of ×' + state.bestStreak + '.',
      [['FINAL SCORE', state.score], ['STARS', totalStars + ' / ' + LEVELS.length * 3], ['HINTS USED', state.hintsUsed]],
      'Play again from level 1', () => startLevel(0, false),
      'Replay this level', () => startLevel(state.level, true));
    say('You finished every level — final score ' + state.score + '!');
  } else {
    showOverlay('LEVEL ' + (state.level + 1) + ' COMPLETE', praise, stars,
      'All ' + level.diffs.length + ' differences found, with a +' + timeBonus + ' time bonus. Next: ' + LEVELS[state.level + 1].name + '.',
      [['LEVEL SCORE', state.levelScore], ['TIME LEFT', fmtTime(state.timeLeft)], ['MISTAKES', state.mistakes]],
      'Next level: ' + LEVELS[state.level + 1].name + ' →', () => startLevel(state.level + 1, true),
      'Replay level', () => { state.score -= state.levelScore; startLevel(state.level, true); });
    say(praise + ' ' + level.name + ' complete — ' + stars + ' star' + (stars > 1 ? 's' : '') + '.');
  }
}
function timeUp() {
  const level = LEVELS[state.level];
  state.phase = 'timeUp';
  state.streak = 0;
  sfx.timeUp();
  syncHud(); paint();
  const remaining = level.diffs.length - state.found.size;
  showOverlay('TIME UP', 'The market lights dim…', 0,
    'You found ' + state.found.size + ' of ' + level.diffs.length + ' differences in ' + level.name +
    ' — ' + remaining + ' still hiding. Wrong clicks cost 5 seconds each, so click only when sure.',
    [['FOUND', state.found.size + ' / ' + level.diffs.length], ['SCORE', state.score], ['MISTAKES', state.mistakes]],
    'Try this level again', () => { state.score -= state.levelScore; startLevel(state.level, true); },
    'Back to level 1', () => startLevel(0, false));
  say('Time up! ' + remaining + ' difference' + (remaining > 1 ? 's were' : ' was') + ' still hiding.');
}

/* ---------------- guessing ---------------- */
function guess(x, y, side) {
  if (state.phase !== 'playing') return;
  ensureAudio();
  const level = LEVELS[state.level];
  let best = -1, bestDist = Infinity;
  level.diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r && dist < bestDist) { best = i; bestDist = dist; }
  });
  if (best >= 0) {
    state.found.add(best);
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const points = 100 + (state.streak - 1) * 25;
    state.score += points;
    state.levelScore += points;
    state.floaters.push({ x: level.diffs[best].x, y: level.diffs[best].y - 30, text: '+' + points, colour: '#a8d86e', until: performance.now() + 1100 });
    if (state.hintMark && Math.hypot(state.hintMark.x - level.diffs[best].x, state.hintMark.y - level.diffs[best].y) < 4) state.hintMark = null;
    sfx.found(state.streak);
    const remaining = level.diffs.length - state.found.size;
    say('Found it! ' + level.diffs[best].label + '. ' +
      (remaining > 0 ? remaining + ' to go' + (state.streak > 1 ? ' — streak ×' + state.streak + '!' : '.') : 'That was the last one!'));
    syncHud(); paint();
    if (remaining === 0) setTimeout(finishLevel, 650);
  } else {
    /* clicking an already-found difference is not a mistake */
    const already = level.diffs.some((d, i) => state.found.has(i) && Math.hypot(x - d.x, y - d.y) <= d.r);
    if (already) { say('Already found that one — keep looking!'); return; }
    state.mistakes += 1;
    state.streak = 0;
    state.score = Math.max(0, state.score - 50);
    state.levelScore = Math.max(0, state.levelScore - 50);
    state.timeLeft = Math.max(0, state.timeLeft - 5);
    state.wrongMarks.push({ x, y, side, until: performance.now() + 750 });
    state.floaters.push({ x, y: y - 26, text: '−50 · −5s', colour: '#ff8a7a', until: performance.now() + 1100 });
    sfx.wrong();
    const board = side === 0 ? boardA : boardB;
    board.classList.remove('shake');
    void board.offsetWidth;
    board.classList.add('shake');
    say('Not a difference — −50 points and −5 seconds. Streak reset.');
    syncHud(); paint();
    if (state.timeLeft <= 0) timeUp();
  }
}
function useHint() {
  if (state.phase !== 'playing' || state.hintsLeft <= 0) return;
  ensureAudio();
  const level = LEVELS[state.level];
  const unfound = level.diffs.map((d, i) => i).filter((i) => !state.found.has(i));
  if (!unfound.length) return;
  const pickIndex = unfound[Math.floor(Math.random() * unfound.length)];
  const d = level.diffs[pickIndex];
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 30);
  state.levelScore = Math.max(0, state.levelScore - 30);
  state.hintMark = { x: d.x, y: d.y, until: performance.now() + 1600 };
  sfx.hint();
  say('Hint (−30): look at the pulsing ring — ' + d.label.charAt(0).toLowerCase() + d.label.slice(1) + '.');
  syncHud(); paint();
}
function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    say('Paused. Press P to keep looking.');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    say('Back to it — ' + (LEVELS[state.level].diffs.length - state.found.size) + ' differences left.');
  } else return;
  sfx.click();
  syncHud(); paint();
}

/* ---------------- input ---------------- */
function boardPoint(event, board) {
  const rect = board.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}
boardA.addEventListener('click', (e) => { state.aim.visible = false; const p = boardPoint(e, boardA); guess(p.x, p.y, 0); });
boardB.addEventListener('click', (e) => { state.aim.visible = false; const p = boardPoint(e, boardB); guess(p.x, p.y, 1); });
$('hintBtn').addEventListener('click', useHint);
$('pauseBtn').addEventListener('click', togglePause);
$('restartBtn').addEventListener('click', () => {
  sfx.click();
  state.score -= state.levelScore;
  startLevel(state.level, true);
});
$('soundBtn').addEventListener('click', (e) => {
  state.soundOn = !state.soundOn;
  e.currentTarget.textContent = state.soundOn ? 'Sound on' : 'Sound off';
  e.currentTarget.setAttribute('aria-pressed', String(state.soundOn));
  if (state.soundOn) sfx.click();
});
const nav = $('levelNav');
LEVELS.forEach((level, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = i + 1;
  b.title = 'Level ' + (i + 1) + ': ' + level.name;
  b.setAttribute('aria-label', b.title);
  b.addEventListener('click', () => {
    if (i === state.level && state.phase === 'playing') return;
    sfx.click();
    state.score -= state.levelScore;
    startLevel(i, true);
  });
  nav.appendChild(b);
});
document.addEventListener('keydown', (e) => {
  const key = e.key;
  if (key === 'h' || key === 'H') { useHint(); return; }
  if (key === 'p' || key === 'P' || key === 'Escape') { togglePause(); return; }
  if (key === 'r' || key === 'R') {
    if (state.phase === 'playing' || state.phase === 'paused') {
      state.score -= state.levelScore;
      startLevel(state.level, true);
    }
    return;
  }
  if (state.phase !== 'playing') return;
  const step = e.shiftKey ? 4 : 16;
  let moved = true;
  if (key === 'ArrowLeft') state.aim.x -= step;
  else if (key === 'ArrowRight') state.aim.x += step;
  else if (key === 'ArrowUp') state.aim.y -= step;
  else if (key === 'ArrowDown') state.aim.y += step;
  else moved = false;
  if (moved) {
    e.preventDefault();
    state.aim.x = Math.max(10, Math.min(W - 10, state.aim.x));
    state.aim.y = Math.max(10, Math.min(H - 10, state.aim.y));
    state.aim.visible = true;
    paint();
    return;
  }
  if (key === 'Enter' || key === ' ') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    state.aim.visible = true;
    guess(state.aim.x, state.aim.y, 0);
  }
});

/* ---------------- clock ---------------- */
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.phase === 'playing') {
    state.timeLeft -= dt;
    state.elapsed += dt;
    const whole = Math.ceil(state.timeLeft);
    if (whole <= 10 && whole > 0 && whole !== state.lastTickSecond) {
      state.lastTickSecond = whole;
      sfx.tick();
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      syncHud(); paint();
      timeUp();
    } else {
      syncHud();
      /* repaint while transient marks are alive */
      const busy = state.hintMark || state.wrongMarks.some((m) => now < m.until) ||
        state.floaters.some((f) => now < f.until);
      if (busy) paint();
      else {
        state.wrongMarks = state.wrongMarks.filter((m) => now < m.until);
        state.floaters = state.floaters.filter((f) => now < f.until);
        if (state.hintMark && now >= state.hintMark.until) { state.hintMark = null; paint(); }
      }
    }
  }
  requestAnimationFrame(frame);
}

/* small read-only handle so automated play-tests can assert HUD state */
window.__mistletoe = {
  state: () => ({
    level: state.level + 1,
    levelName: LEVELS[state.level].name,
    found: state.found.size,
    total: LEVELS[state.level].diffs.length,
    remaining: LEVELS[state.level].diffs.length - state.found.size,
    score: state.score,
    streak: state.streak,
    mistakes: state.mistakes,
    hintsLeft: state.hintsLeft,
    timeLeft: Math.round(state.timeLeft * 10) / 10,
    phase: state.phase,
    aim: { x: state.aim.x, y: state.aim.y, visible: state.aim.visible },
  }),
};

startLevel(0, false);
requestAnimationFrame(frame);
