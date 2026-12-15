// Twin Lanterns — a spot-the-difference game in six postcard scenes.
//
// Two near-identical pictures sit side by side; click (or mark with the
// keyboard magnifier) every place where they disagree before the lantern
// clock runs out. Finds ring both panels and climb a combo ladder, misclicks
// burn five seconds, and a hint lantern pulses around one unfound difference
// for a score toll. Scenes are generated from a seed (scenes.js) and painted
// in code (render.js), so the game plays offline from its own files.

import { LEVELS, PANEL_W, PANEL_H, buildLevel } from './scenes.js';
import { drawPanel } from './render.js';
import {
  soundFound, soundMiss, soundHint, soundClear, soundLose, soundTick,
  toggleMute, isMuted,
} from './audio.js';

const W = 1280, H = 720;
const LEFT = { x: 36, y: 124 };
const RIGHT = { x: W - 36 - PANEL_W, y: 124 };
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 7 : (Date.now() % 100000) + 1);

const game = {
  state: 'title', // title | playing | paused | cleared | lost | won
  levelIndex: 0,
  scene: null,
  score: 0,
  combo: 0,
  bestCombo: 0,
  misclicks: 0,
  hintsLeft: 2,
  hintsUsed: 0,
  timeLeft: 0,
  totalTime: 0,
  message: '',
  messageUntil: 0,
  particles: [],
  floaters: [],
  misses: [],
  hint: null, // {x, y, until}
  cursor: { side: 0, x: PANEL_W / 2, y: PANEL_H / 2, shown: false },
  shakeUntil: 0,
  lastTickSecond: -1,
  startedAt: 0,
};

function remaining() {
  return game.scene.differences.filter((d) => !d.found).length;
}
function foundCount() {
  return game.scene.differences.length - remaining();
}

function say(text) {
  game.message = text;
  game.messageUntil = performance.now() + 2600;
  statusEl.textContent = text;
}

function loadLevel(index, keepScore = true, rollback = false) {
  // Restarting or retrying a scene replays the same seed, so roll the run
  // totals back to the snapshot taken when the scene began — otherwise
  // find, restart, find again would farm score without limit.
  if (rollback && game.levelStart) {
    game.score = game.levelStart.score;
    game.misclicks = game.levelStart.misclicks;
    game.hintsUsed = game.levelStart.hintsUsed;
    game.bestCombo = game.levelStart.bestCombo;
    game.totalTime = game.levelStart.totalTime;
  }
  game.levelIndex = index;
  game.scene = buildLevel(index, seed);
  game.timeLeft = game.scene.level.seconds;
  game.combo = 0;
  game.hintsLeft = 2;
  game.hint = null;
  game.misses = [];
  game.floaters = [];
  game.particles = [];
  game.lastTickSecond = -1;
  if (!keepScore) {
    game.score = 0;
    game.misclicks = 0;
    game.hintsUsed = 0;
    game.bestCombo = 0;
    game.totalTime = 0;
  }
  game.levelStart = {
    score: game.score,
    misclicks: game.misclicks,
    hintsUsed: game.hintsUsed,
    bestCombo: game.bestCombo,
    totalTime: game.totalTime,
  };
}

function startRun() {
  loadLevel(0, false);
  game.state = 'playing';
  game.startedAt = performance.now();
  say(`${game.scene.level.name}: find ${game.scene.differences.length} differences.`);
}

function burst(x, y, color) {
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
    const v = 40 + Math.random() * 110;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.75, max: 0.75, color, r: 2 + Math.random() * 3,
    });
  }
}

function floater(x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 1.15 });
}

const PRAISE = ['Found it!', 'Sharp eyes!', 'There it is!', 'Got one!', 'Keen spot!', 'Yes — that one!'];

function markAt(side, px, py) {
  if (game.state !== 'playing') return;
  const origin = side === 0 ? LEFT : RIGHT;
  // Nearest ring wins: big objects have wide hit radii that can overlap.
  const nearest = (found) => game.scene.differences
    .filter((d) => d.found === found && Math.hypot(d.x - px, d.y - py) <= d.r + 6)
    .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0];
  const hit = nearest(false);
  const already = nearest(true);
  if (already && !hit) { say('That one is already ringed.'); return; }
  if (hit) {
    hit.found = true;
    hit.foundAt = performance.now();
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    const points = 100 + (game.combo - 1) * 25;
    game.score += points;
    soundFound(game.combo - 1);
    burst(origin.x + hit.x, origin.y + hit.y, '#ffd166');
    burst((side === 0 ? RIGHT : LEFT).x + hit.x, origin.y + hit.y, '#7bf1c8');
    floater(origin.x + hit.x, origin.y + hit.y - 34, `+${points}`, '#ffd166');
    const left = remaining();
    say(left === 0 ? 'Scene cleared!' : `${PRAISE[(game.combo - 1) % PRAISE.length]} ${left} to go.`);
    if (left === 0) clearLevel();
  } else {
    game.combo = 0;
    game.misclicks += 1;
    game.timeLeft = Math.max(0, game.timeLeft - 5);
    game.score = Math.max(0, game.score - 30);
    game.misses.push({ side, x: px, y: py, at: performance.now() });
    game.shakeUntil = performance.now() + 260;
    soundMiss();
    floater(origin.x + px, origin.y + py - 26, '-5s', '#ff7b7b');
    say('No difference there — five seconds burned.');
    if (game.timeLeft <= 0) loseLevel();
  }
}

function clearLevel() {
  const bonus = Math.round(game.timeLeft) * 5;
  game.score += bonus;
  soundClear();
  if (game.levelIndex >= LEVELS.length - 1) {
    game.state = 'won';
    say(`All six scenes cleared! Final score ${game.score}.`);
  } else {
    game.state = 'cleared';
    game.clearBonus = bonus;
    say(`${game.scene.level.name} cleared — time bonus +${bonus}.`);
  }
}

function loseLevel() {
  game.state = 'lost';
  soundLose();
  say(`Time up — ${remaining()} differences stayed hidden.`);
}

function useHint() {
  if (game.state !== 'playing') return;
  const open = game.scene.differences.filter((d) => !d.found);
  if (!open.length) return;
  if (game.hintsLeft <= 0) { say('No hint lanterns left in this scene.'); return; }
  game.hintsLeft -= 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - 100);
  const target = open[Math.floor(Math.random() * open.length)];
  game.hint = { x: target.x, y: target.y, until: performance.now() + 2400 };
  soundHint();
  say('The lantern glows near one difference… (-100)');
}

// ---------- layout helpers ----------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function pill(x, y, w, h, fill) {
  roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

const BUTTONS = [
  { id: 'hint', label: () => `Hint lantern (${game.hintsLeft})  H`, x: 36, y: 648, w: 252, h: 44 },
  { id: 'pause', label: () => (game.state === 'paused' ? 'Resume  P' : 'Pause  P'), x: 304, y: 648, w: 150, h: 44 },
  { id: 'restart', label: () => 'Restart scene  R', x: 470, y: 648, w: 208, h: 44 },
  { id: 'mute', label: () => (isMuted() ? 'Sound off  M' : 'Sound on  M'), x: 694, y: 648, w: 176, h: 44 },
];

function drawHeader(now) {
  text('🏮 Twin Lanterns', 36, 38, 34, '#ffe9a3');
  text(`Scene ${game.levelIndex + 1} of ${LEVELS.length} · ${game.scene.level.name}`, 38, 74, 19, '#aebbe8', 'left', 600);

  // The counter the whole game hangs on: found, total, and how many remain.
  const total = game.scene.differences.length;
  const found = foundCount();
  pill(430, 18, 420, 58, 'rgba(255,209,102,0.16)');
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  roundRect(430, 18, 420, 58, 29);
  ctx.stroke();
  text(`${found} / ${total} found`, 640, 38, 27, '#ffd166', 'center', 800);
  text(remaining() === 1 ? '1 difference remains' : `${remaining()} differences remain`, 640, 64, 16, '#ffe9a3', 'center', 600);
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(640 + (i - (total - 1) / 2) * 26, 92, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < found ? '#ffd166' : 'rgba(174,187,232,0.35)';
    ctx.fill();
  }

  const secs = Math.max(0, Math.ceil(game.timeLeft));
  const danger = game.state === 'playing' && secs <= 15;
  const pulse = danger && Math.floor(now / 300) % 2 === 0;
  text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 1244, 36, 34,
    danger ? (pulse ? '#ff7b7b' : '#ffb3b3') : '#f4f1de', 'right', 800);
  text(`Score ${game.score}${game.combo > 1 ? `   ·   combo x${game.combo}` : ''}`, 1244, 72, 19, '#aebbe8', 'right', 600);

  // Lantern-clock bar: drains across the whole width, reddens near the end.
  const frac = Math.max(0, game.timeLeft / game.scene.level.seconds);
  pill(36, 104, W - 72, 10, 'rgba(174,187,232,0.22)');
  if (frac > 0) pill(36, 104, (W - 72) * frac, 10, danger ? '#ff7b7b' : '#ffd166');
}

function drawMarkers(origin, now) {
  for (const d of game.scene.differences) {
    if (d.found) {
      const age = Math.min(1, (now - (d.foundAt || 0)) / 320);
      const r = d.r * (1.5 - 0.5 * age);
      ctx.beginPath();
      ctx.arc(origin.x + d.x, origin.y + d.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(origin.x + d.x, origin.y + d.y, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      text('✓', origin.x + d.x + r * 0.72, origin.y + d.y - r * 0.72, 20, '#ffd166', 'center', 800);
    } else if (game.state === 'lost') {
      ctx.beginPath();
      ctx.arc(origin.x + d.x, origin.y + d.y, d.r, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff7b7b';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (game.hint && now < game.hint.until) {
    const t = 1 - (game.hint.until - now) / 2400;
    for (const o of [LEFT, RIGHT]) {
      const r = 26 + Math.sin(t * Math.PI * 6) * 10 + t * 18;
      ctx.beginPath();
      ctx.arc(o.x + game.hint.x, o.y + game.hint.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(123,241,200,${0.9 - t * 0.5})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
}

function drawPanels(now) {
  const shake = now < game.shakeUntil ? Math.sin(now / 18) * 4 : 0;
  for (const [origin, mutated, label] of [[LEFT, false, 'ORIGINAL'], [RIGHT, true, 'TWIN']]) {
    ctx.save();
    ctx.translate(shake, 0);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundRect(origin.x - 4, origin.y - 4, PANEL_W + 8, PANEL_H + 8, 14);
    ctx.fillStyle = '#1b2450';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(shake, 0);
    roundRect(origin.x, origin.y, PANEL_W, PANEL_H, 10);
    ctx.clip();
    drawPanel(ctx, game.scene, mutated, origin.x, origin.y);
    ctx.restore();
    ctx.save();
    ctx.translate(shake, 0);
    drawMarkers(origin, now);
    pill(origin.x + 12, origin.y + 12, 118, 28, 'rgba(11,16,38,0.62)');
    text(label, origin.x + 71, origin.y + 27, 15, '#ffe9a3', 'center', 800);
    ctx.restore();
  }
  // Misses: a fading red X where the player guessed wrong.
  game.misses = game.misses.filter((m) => now - m.at < 900);
  for (const m of game.misses) {
    const o = m.side === 0 ? LEFT : RIGHT;
    const a = 1 - (now - m.at) / 900;
    ctx.strokeStyle = `rgba(255,90,90,${a})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(o.x + m.x - 13, o.y + m.y - 13); ctx.lineTo(o.x + m.x + 13, o.y + m.y + 13);
    ctx.moveTo(o.x + m.x + 13, o.y + m.y - 13); ctx.lineTo(o.x + m.x - 13, o.y + m.y + 13);
    ctx.stroke();
  }
  // Keyboard magnifier.
  if (game.cursor.shown && game.state === 'playing') {
    const o = game.cursor.side === 0 ? LEFT : RIGHT;
    const cx = o.x + game.cursor.x, cy = o.y + game.cursor.y;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#7bf1c8';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 18, cy);
    ctx.moveTo(cx + 18, cy); ctx.lineTo(cx + 42, cy);
    ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 18);
    ctx.moveTo(cx, cy + 18); ctx.lineTo(cx, cy + 42);
    ctx.stroke();
  }
}

function drawFooter(now) {
  const showMessage = now < game.messageUntil && game.message;
  text(showMessage ? game.message : 'Click a difference in either picture. Wrong clicks burn 5 seconds.',
    36, 620, 20, showMessage ? '#ffe9a3' : '#aebbe8', 'left', 600);
  text('Arrows move magnifier · Enter marks · Tab switches picture', 1244, 620, 16, '#7d8ac0', 'right', 600);
  for (const b of BUTTONS) {
    roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = 'rgba(174,187,232,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(174,187,232,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(b.label(), b.x + b.w / 2, b.y + b.h / 2 + 1, 18, '#f4f1de', 'center', 700);
  }
  // Scene progress lanterns.
  for (let i = 0; i < LEVELS.length; i++) {
    const x = 960 + i * 46, y = 670;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = i < game.levelIndex ? '#ffd166'
      : i === game.levelIndex ? '#7bf1c8' : 'rgba(174,187,232,0.25)';
    ctx.fill();
    text(String(i + 1), x, y + 1, 15, '#10142e', 'center', 800);
  }
}

function overlayCard(title, lines, action) {
  ctx.fillStyle = 'rgba(8,11,30,0.72)';
  ctx.fillRect(0, 0, W, H);
  roundRect(340, 150, 600, 420, 22);
  ctx.fillStyle = '#171f47';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(title, 640, 215, 42, '#ffe9a3', 'center', 800);
  lines.forEach((line, i) => text(line, 640, 275 + i * 36, 21, '#dfe6ff', 'center', 600));
  pill(490, 478, 300, 56, '#ffd166');
  text(action, 640, 507, 24, '#10142e', 'center', 800);
  game.actionRect = { x: 490, y: 478, w: 300, h: 56 };
}

function grade() {
  const par = 5200;
  if (game.score >= par && game.misclicks <= 4) return 'S — Lantern Master';
  if (game.score >= 4200) return 'A — Sharp-eyed';
  if (game.score >= 3200) return 'B — Keen observer';
  return 'C — Warming up';
}

function draw(now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#10142e');
  g.addColorStop(1, '#1d2757');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  drawHeader(now);
  drawPanels(now);
  drawFooter(now);

  // Particles and floating score text.
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(f.text, f.x, f.y, 24, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;

  if (game.state === 'title') {
    overlayCard('🏮 Twin Lanterns', [
      'Two postcards, almost twins. Spot every difference',
      'before the lantern clock burns down.',
      '',
      'Click either picture to ring a difference.',
      'Wrong clicks cost 5 seconds. Streaks build combo points.',
      'Six scenes, each denser and sneakier than the last.',
    ], 'Start hunting  (Enter)');
  } else if (game.state === 'paused') {
    overlayCard('Paused', ['The lanterns wait for you.', `Scene ${game.levelIndex + 1} · ${foundCount()} of ${game.scene.differences.length} found.`], 'Resume  (P)');
  } else if (game.state === 'cleared') {
    overlayCard(`${game.scene.level.name} cleared!`, [
      `Time bonus +${game.clearBonus}`,
      `Score ${game.score} · best combo x${Math.max(1, game.bestCombo)}`,
      '',
      `Next: ${LEVELS[game.levelIndex + 1].name} — ${LEVELS[game.levelIndex + 1].differences} differences,`,
      'denser scene, subtler tricks.',
    ], 'Next scene  (Enter)');
  } else if (game.state === 'lost') {
    overlayCard('The lantern went out', [
      `${remaining()} differences stayed hidden — they are ringed in red.`,
      `Score ${game.score}. Study them, then try the scene again.`,
    ], 'Retry scene  (Enter)');
  } else if (game.state === 'won') {
    overlayCard('All six scenes cleared! 🏮', [
      `Final score ${game.score}`,
      `Grade: ${grade()}`,
      `Best combo x${Math.max(1, game.bestCombo)} · misclicks ${game.misclicks} · hints used ${game.hintsUsed}`,
      '',
      'Every twin told apart. The lanterns can rest.',
    ], 'Play again  (Enter)');
  }
}

// ---------- simulation ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (game.state === 'playing' && !shot) {
    game.timeLeft -= dt;
    game.totalTime += dt;
    const secs = Math.ceil(game.timeLeft);
    if (secs <= 10 && secs >= 1 && secs !== game.lastTickSecond) {
      game.lastTickSecond = secs;
      soundTick();
    }
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      loseLevel();
    }
  }
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) {
    f.life -= dt;
    f.y -= 42 * dt;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  draw(now);
  requestAnimationFrame(frame);
}

// ---------- input ----------
function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

function setPaused(paused) {
  // Freeze the hint lantern's remaining glow while paused instead of
  // letting its wall-clock deadline expire behind the pause card.
  const now = performance.now();
  if (paused && game.state === 'playing') {
    if (game.hint) game.hint.leftMs = Math.max(0, game.hint.until - now);
    game.state = 'paused';
  } else if (!paused && game.state === 'paused') {
    if (game.hint && game.hint.leftMs != null) {
      game.hint.until = now + game.hint.leftMs;
      game.hint.leftMs = null;
    }
    game.state = 'playing';
  }
}

function primaryAction() {
  if (game.state === 'title' || game.state === 'won') startRun();
  else if (game.state === 'cleared') {
    loadLevel(game.levelIndex + 1);
    game.state = 'playing';
    say(`${game.scene.level.name}: find ${game.scene.differences.length} differences.`);
  } else if (game.state === 'lost') {
    loadLevel(game.levelIndex, true, true);
    game.state = 'playing';
    say(`${game.scene.level.name} again — ${game.scene.differences.length} differences.`);
  } else if (game.state === 'paused') setPaused(false);
}

canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev);
  if (game.state !== 'playing') {
    const a = game.actionRect;
    if (a && p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h) primaryAction();
    return;
  }
  for (const b of BUTTONS) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'hint') useHint();
      else if (b.id === 'pause') setPaused(true);
      else if (b.id === 'restart') { loadLevel(game.levelIndex, true, true); say('Scene restarted.'); }
      else if (b.id === 'mute') say(toggleMute() ? 'Sound off.' : 'Sound on.');
      return;
    }
  }
  for (const [side, origin] of [[0, LEFT], [1, RIGHT]]) {
    const px = p.x - origin.x, py = p.y - origin.y;
    if (px >= 0 && px <= PANEL_W && py >= 0 && py <= PANEL_H) {
      game.cursor = { side, x: px, y: py, shown: false };
      markAt(side, px, py);
      return;
    }
  }
});

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  const step = ev.shiftKey ? 6 : 18;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) ev.preventDefault();
  if (key === 'enter' || (key === ' ' && game.state !== 'playing')) {
    if (game.state === 'playing' && key === 'enter') {
      game.cursor.shown = true;
      markAt(game.cursor.side, game.cursor.x, game.cursor.y);
    } else primaryAction();
    return;
  }
  if (key === 'h') useHint();
  else if (key === 'm') say(toggleMute() ? 'Sound off.' : 'Sound on.');
  else if (key === 'p') {
    if (game.state === 'playing') setPaused(true);
    else if (game.state === 'paused') setPaused(false);
  } else if (key === 'r' && (game.state === 'playing' || game.state === 'lost')) {
    loadLevel(game.levelIndex, true, true);
    game.state = 'playing';
    say('Scene restarted.');
  } else if (key === 'tab') {
    ev.preventDefault();
    game.cursor.side = game.cursor.side ? 0 : 1;
    game.cursor.shown = true;
  } else if (game.state === 'playing') {
    const c = game.cursor;
    if (key === 'arrowleft' || key === 'a') c.x -= step;
    else if (key === 'arrowright' || key === 'd') c.x += step;
    else if (key === 'arrowup' || key === 'w') c.y -= step;
    else if (key === 'arrowdown' || key === 's') c.y += step;
    else if (key === ' ') { c.shown = true; markAt(c.side, c.x, c.y); return; }
    else return;
    c.x = Math.max(8, Math.min(PANEL_W - 8, c.x));
    c.y = Math.max(8, Math.min(PANEL_H - 8, c.y));
    c.shown = true;
  }
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
}
window.addEventListener('resize', resize);
resize();

// ---------- screenshot poses (shots.json) ----------
// Each pose stages a real mid-game moment deterministically: differences
// already ringed on both panels, several still hidden, counter mid-count.
function stageShot() {
  const poses = {
    cover: { level: 1, found: 3, score: 425, combo: 3, time: 96 },
    play: { level: 3, found: 3, score: 1480, combo: 2, time: 82 },
    hint: { level: 4, found: 4, score: 2210, combo: 4, time: 64, hint: true },
    win: { level: 5, found: 10, score: 5480, combo: 6, time: 41, won: true },
  };
  const pose = poses[shot] || poses.cover;
  loadLevel(pose.level, false);
  game.score = pose.score;
  game.combo = pose.combo;
  game.bestCombo = Math.max(pose.combo, 5);
  game.misclicks = pose.won ? 3 : 1;
  game.hintsUsed = pose.hint ? 1 : 0;
  game.timeLeft = pose.time;
  const now = performance.now();
  game.scene.differences.forEach((d, i) => {
    if (i < pose.found) { d.found = true; d.foundAt = now - 400; }
  });
  if (pose.hint) {
    const open = game.scene.differences.find((d) => !d.found);
    game.hint = { x: open.x, y: open.y, until: now + 2000 };
    game.hintsLeft = 1;
  }
  game.state = pose.won ? 'won' : 'playing';
  game.message = pose.won ? '' : `${remaining()} differences remain — keep hunting!`;
  game.messageUntil = now + 60000;
}

loadLevel(0, false);
if (shot) stageShot();
requestAnimationFrame(frame);
