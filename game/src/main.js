// Twin Lanterns — a spot-the-difference game across six polar nights.
//
// Two pictures sit side by side; the right one hides a handful of
// changes. Click a change in either picture to mark it. Misclicks cost
// time and points, quick finds build a combo, and two hints per level
// will point at whatever is still hiding. Restarting a level rolls the
// score back to what it was when the level began, so there is no
// farming the same lantern twice.

import { PANEL_W, PANEL_H, LEVELS, buildLevel, levelCount } from './scenes.js';
import {
  drawPanel,
  drawFoundRing,
  drawMissedRing,
  drawHintRing,
  drawMisclick,
  drawMagnifier,
  drawButton,
  drawHud,
  drawOverlay,
} from './render.js';

// ------------------------------------------------------------- layout

const VIEW_W = 1280;
const VIEW_H = 760;
const PANEL_Y = 96;
const LEFT_X = 24;
const RIGHT_X = LEFT_X + PANEL_W + 32;
const BUTTON_Y = PANEL_Y + PANEL_H + 22;
const BUTTON_H = 46;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

canvas.width = VIEW_W;
canvas.height = VIEW_H;
canvas.style.maxWidth = '100vw';
canvas.style.maxHeight = '100vh';
canvas.style.display = 'block';
canvas.style.margin = '0 auto';
canvas.style.touchAction = 'manipulation';
canvas.tabIndex = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H, 1.6);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// -------------------------------------------------------------- sound
// Small synthesized blips; created lazily on the first user gesture so
// browsers do not complain, and silent if audio is unavailable.

let audioCtx = null;
function beep(freq, seconds, type = 'sine', gain = 0.06) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + seconds);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + seconds);
  } catch {
    // A quiet game is still a game.
  }
}
const soundFound = (combo) => beep(620 + combo * 60, 0.16, 'triangle', 0.07);
const soundMiss = () => beep(160, 0.2, 'sawtooth', 0.04);
const soundTick = () => beep(980, 0.06, 'square', 0.025);
const soundClear = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.07), i * 110));
const soundLose = () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.26, 'triangle', 0.06), i * 150));

// -------------------------------------------------------------- state

const game = {
  screen: 'menu', // menu | playing | paused | cleared | lost | won
  levelIndex: 0,
  scene: null,
  score: 0,
  combo: 0,
  bestCombo: 0,
  misclicks: 0,
  hintsLeft: 2,
  hintsUsed: 0,
  secondsLeft: 0,
  snapshot: null,
  hint: null, // { diffId, remaining }
  misclickMarks: [], // { side, x, y, age }
  floaters: [], // { x, y, text, age, color }
  magnifier: { side: 'left', x: PANEL_W / 2, y: PANEL_H / 2, active: false },
  hoverButton: null,
  lastTickSecond: -1,
  time: 0,
};

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function takeSnapshot() {
  game.snapshot = {
    score: game.score,
    misclicks: game.misclicks,
    hintsUsed: game.hintsUsed,
    bestCombo: game.bestCombo,
  };
}

function restoreSnapshot() {
  if (!game.snapshot) return;
  game.score = game.snapshot.score;
  game.misclicks = game.snapshot.misclicks;
  game.hintsUsed = game.snapshot.hintsUsed;
  game.bestCombo = game.snapshot.bestCombo;
}

// Start (or restart) a level. Restarting first rolls the run back to
// the snapshot taken when the level began, so points found before a
// restart cannot be earned a second time.
function startLevel(index, { rollback = false } = {}) {
  if (rollback) restoreSnapshot();
  game.levelIndex = index;
  game.scene = buildLevel(index);
  game.combo = 0;
  game.hintsLeft = 2;
  game.hint = null;
  game.misclickMarks = [];
  game.floaters = [];
  game.secondsLeft = game.scene.level.seconds;
  game.lastTickSecond = -1;
  game.screen = 'playing';
  takeSnapshot();
  announce(
    `Level ${index + 1}, ${game.scene.level.name}. Find ${game.scene.differences.length} differences.`,
  );
}

function startRun() {
  game.score = 0;
  game.misclicks = 0;
  game.hintsUsed = 0;
  game.bestCombo = 0;
  startLevel(0);
}

function foundCount() {
  return game.scene.differences.filter((d) => d.found).length;
}

function addFloater(side, x, y, text, color) {
  const ox = side === 'left' ? LEFT_X : RIGHT_X;
  game.floaters.push({ x: ox + x, y: PANEL_Y + y, text, age: 0, color });
}

// ------------------------------------------------------------- actions

function markAt(side, localX, localY) {
  if (game.screen !== 'playing') return;
  const open = game.scene.differences.filter((d) => !d.found);
  // Nearest difference whose ring contains the click wins, so a click
  // in the overlap of two rings credits the closer one.
  let best = null;
  let bestDist = Infinity;
  for (const diff of open) {
    const dist = Math.hypot(diff.x - localX, diff.y - localY);
    if (dist <= diff.r && dist < bestDist) {
      best = diff;
      bestDist = dist;
    }
  }
  if (best) {
    best.found = true;
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    const points = 100 + 25 * (game.combo - 1);
    game.score += points;
    addFloater(side, best.x, best.y - best.r, `+${points}`, '#ffd23f');
    if (game.hint && game.hint.diffId === best.id) game.hint = null;
    soundFound(game.combo);
    announce(`Found ${foundCount()} of ${game.scene.differences.length}.`);
    if (foundCount() === game.scene.differences.length) clearLevel();
    return;
  }
  // A misclick: five seconds and thirty points, combo gone.
  game.combo = 0;
  game.misclicks += 1;
  game.score = Math.max(0, game.score - 30);
  game.secondsLeft = Math.max(0, game.secondsLeft - 5);
  game.misclickMarks.push({ side, x: localX, y: localY, age: 0 });
  addFloater(side, localX, localY - 18, '-5s', '#ff6b6b');
  soundMiss();
  announce('Not a difference. Five seconds lost.');
  if (game.secondsLeft <= 0) loseLevel();
}

function useHint() {
  if (game.screen !== 'playing' || game.hintsLeft <= 0) return;
  const open = game.scene.differences.filter((d) => !d.found);
  if (open.length === 0) return;
  const diff = open[Math.floor(Math.random() * open.length)];
  game.hintsLeft -= 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - 100);
  game.hint = { diffId: diff.id, remaining: 2.6 };
  addFloater('right', diff.x, diff.y - diff.r - 6, 'Hint -100', '#78e6ff');
  beep(880, 0.14, 'sine', 0.05);
  announce(`Hint used. ${game.hintsLeft} left this level.`);
}

function clearLevel() {
  const bonus = Math.floor(game.secondsLeft) * 5;
  game.score += bonus;
  game.lastBonus = bonus;
  soundClear();
  if (game.levelIndex + 1 >= levelCount()) {
    game.screen = 'won';
    announce(`You cleared every level. Final score ${game.score}.`);
  } else {
    game.screen = 'cleared';
    announce(`Level clear. Time bonus ${bonus}. Score ${game.score}.`);
  }
}

function loseLevel() {
  game.screen = 'lost';
  game.hint = null;
  soundLose();
  announce(
    `Time up. ${game.scene.differences.length - foundCount()} differences were still hiding, circled in red.`,
  );
}

function togglePause() {
  if (game.screen === 'playing') {
    game.screen = 'paused';
    announce('Paused.');
  } else if (game.screen === 'paused') {
    game.screen = 'playing';
    announce('Resumed.');
  }
}

// -------------------------------------------------------------- buttons

function currentButtons() {
  const mid = VIEW_W / 2;
  const mk = (id, label, x, w = 190, disabled = false) => ({
    id, label, x, y: BUTTON_Y, w, h: BUTTON_H, disabled,
  });
  switch (game.screen) {
    case 'menu':
      return [mk('start', 'Start the hunt', mid - 130, 260)];
    case 'playing':
      return [
        mk('hint', `Hint (${game.hintsLeft})`, mid - 310, 190, game.hintsLeft <= 0),
        mk('pause', 'Pause', mid - 95),
        mk('restart', 'Restart level', mid + 120),
      ];
    case 'paused':
      return [mk('resume', 'Resume', mid - 215), mk('restart', 'Restart level', mid + 25)];
    case 'cleared':
      return [mk('next', 'Next level', mid - 215), mk('menu', 'Menu', mid + 25)];
    case 'lost':
      return [mk('retry', 'Try again', mid - 215), mk('menu', 'Menu', mid + 25)];
    case 'won':
      return [mk('again', 'Play again', mid - 215), mk('menu', 'Menu', mid + 25)];
    default:
      return [];
  }
}

function pressButton(id) {
  if (id === 'start' || id === 'again') startRun();
  else if (id === 'hint') useHint();
  else if (id === 'pause' || id === 'resume') togglePause();
  else if (id === 'restart' || id === 'retry') startLevel(game.levelIndex, { rollback: true });
  else if (id === 'next') startLevel(game.levelIndex + 1);
  else if (id === 'menu') {
    game.screen = 'menu';
    game.scene = buildLevel(0);
    announce('Twin Lanterns. Press Start the hunt.');
  }
}

// ---------------------------------------------------------------- input

function toViewCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function panelAt(x, y) {
  if (y < PANEL_Y || y > PANEL_Y + PANEL_H) return null;
  if (x >= LEFT_X && x <= LEFT_X + PANEL_W) return { side: 'left', x: x - LEFT_X, y: y - PANEL_Y };
  if (x >= RIGHT_X && x <= RIGHT_X + PANEL_W) return { side: 'right', x: x - RIGHT_X, y: y - PANEL_Y };
  return null;
}

canvas.addEventListener('pointerdown', (event) => {
  canvas.focus();
  const { x, y } = toViewCoords(event);
  for (const button of currentButtons()) {
    if (!button.disabled && x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      pressButton(button.id);
      return;
    }
  }
  const panel = panelAt(x, y);
  if (panel) {
    game.magnifier.active = false;
    markAt(panel.side, panel.x, panel.y);
  }
});

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = toViewCoords(event);
  game.hoverButton = null;
  for (const button of currentButtons()) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      game.hoverButton = button.id;
    }
  }
  canvas.style.cursor = game.hoverButton ? 'pointer' : 'crosshair';
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' || key.startsWith('arrow')) event.preventDefault();

  if (game.screen === 'menu' && (key === 'enter' || key === ' ')) return startRun();
  if (game.screen === 'cleared' && key === 'enter') return startLevel(game.levelIndex + 1);
  if (game.screen === 'lost' && key === 'enter') return startLevel(game.levelIndex, { rollback: true });
  if (game.screen === 'won' && key === 'enter') return startRun();

  if (key === 'p' || key === ' ') return togglePause();
  if (key === 'r' && (game.screen === 'playing' || game.screen === 'paused' || game.screen === 'lost')) {
    return startLevel(game.levelIndex, { rollback: true });
  }
  if (key === 'h') return useHint();

  // Magnifier: arrows move it, Tab swaps picture, Enter marks.
  const mag = game.magnifier;
  const step = event.shiftKey ? 42 : 14;
  if (key.startsWith('arrow')) {
    mag.active = true;
    if (key === 'arrowleft') mag.x -= step;
    if (key === 'arrowright') mag.x += step;
    if (key === 'arrowup') mag.y -= step;
    if (key === 'arrowdown') mag.y += step;
    mag.x = Math.min(Math.max(mag.x, 8), PANEL_W - 8);
    mag.y = Math.min(Math.max(mag.y, 8), PANEL_H - 8);
  } else if (key === 'tab') {
    event.preventDefault();
    mag.active = true;
    mag.side = mag.side === 'left' ? 'right' : 'left';
  } else if (key === 'enter' && game.screen === 'playing') {
    markAt(mag.side, mag.x, mag.y);
  }
});

// --------------------------------------------------------------- update

function update(dt) {
  game.time += dt;
  for (const mark of game.misclickMarks) mark.age += dt;
  game.misclickMarks = game.misclickMarks.filter((m) => m.age < 0.8);
  for (const floater of game.floaters) floater.age += dt;
  game.floaters = game.floaters.filter((f) => f.age < 1.4);

  if (game.screen !== 'playing') return;

  // The clock, the hint ring, and everything else freeze together
  // while paused, because update simply stops here.
  game.secondsLeft = Math.max(0, game.secondsLeft - dt);
  if (game.hint) {
    game.hint.remaining -= dt;
    if (game.hint.remaining <= 0) game.hint = null;
  }
  const whole = Math.ceil(game.secondsLeft);
  if (whole <= 10 && whole > 0 && whole !== game.lastTickSecond) {
    game.lastTickSecond = whole;
    soundTick();
  }
  if (game.secondsLeft <= 0) loseLevel();
}

// ----------------------------------------------------------------- draw

function drawScene() {
  const { scene } = game;
  drawPanel(ctx, scene.level, scene.left, LEFT_X, PANEL_Y);
  drawPanel(ctx, scene.level, scene.right, RIGHT_X, PANEL_Y);

  for (const diff of scene.differences) {
    if (diff.found) {
      drawFoundRing(ctx, LEFT_X + diff.x, PANEL_Y + diff.y, diff.r, game.time);
      drawFoundRing(ctx, RIGHT_X + diff.x, PANEL_Y + diff.y, diff.r, game.time);
    } else if (game.screen === 'lost') {
      drawMissedRing(ctx, LEFT_X + diff.x, PANEL_Y + diff.y, diff.r);
      drawMissedRing(ctx, RIGHT_X + diff.x, PANEL_Y + diff.y, diff.r);
    }
  }

  if (game.hint && game.screen === 'playing') {
    const diff = scene.differences.find((d) => d.id === game.hint.diffId);
    if (diff && !diff.found) {
      const t = 2.6 - game.hint.remaining;
      drawHintRing(ctx, LEFT_X + diff.x, PANEL_Y + diff.y, diff.r, t);
      drawHintRing(ctx, RIGHT_X + diff.x, PANEL_Y + diff.y, diff.r, t);
    }
  }

  for (const mark of game.misclickMarks) {
    const ox = mark.side === 'left' ? LEFT_X : RIGHT_X;
    drawMisclick(ctx, ox + mark.x, PANEL_Y + mark.y, mark.age);
  }

  if (game.magnifier.active && game.screen === 'playing') {
    const ox = game.magnifier.side === 'left' ? LEFT_X : RIGHT_X;
    drawMagnifier(ctx, ox + game.magnifier.x, PANEL_Y + game.magnifier.y);
  }
}

function drawFloaters() {
  ctx.save();
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const floater of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - floater.age / 1.4);
    ctx.fillStyle = floater.color;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(floater.text, floater.x, floater.y - floater.age * 42);
  }
  ctx.restore();
}

function draw() {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#0a1830');
  bg.addColorStop(1, '#12283f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (!game.scene) game.scene = buildLevel(0);
  drawHud(ctx, {
    width: VIEW_W,
    levelName: game.scene.level.name,
    levelIndex: game.levelIndex,
    levelTotal: levelCount(),
    found: foundCount(),
    total: game.scene.differences.length,
    secondsLeft: game.screen === 'menu' ? game.scene.level.seconds : game.secondsLeft,
    score: game.score,
    combo: game.combo,
    urgent: game.screen === 'playing' && game.secondsLeft <= 10,
  });
  drawScene();
  drawFloaters();

  if (game.screen === 'menu') {
    drawOverlay(ctx, VIEW_W, VIEW_H, 'Twin Lanterns', [
      'Two pictures, one polar night, a few quiet changes.',
      'Click a difference in either picture to mark it.',
      'Misclicks cost 5 seconds. Hints cost 100 points.',
      'Clear all six levels from Aurora Harbor to Midnight Station.',
    ]);
  } else if (game.screen === 'paused') {
    drawOverlay(ctx, VIEW_W, VIEW_H, 'Paused', [
      'The lanterns wait. So does the clock.',
      'Press P or Resume to keep hunting.',
    ], 'rgba(120, 200, 255, 0.8)');
  } else if (game.screen === 'cleared') {
    drawOverlay(ctx, VIEW_W, VIEW_H, `${game.scene.level.name} clear`, [
      `Time bonus +${game.lastBonus || 0}`,
      `Best combo ×${Math.max(game.bestCombo, 1)} · Misclicks ${game.misclicks}`,
      `Score ${game.score}`,
    ]);
  } else if (game.screen === 'lost') {
    const missed = game.scene.differences.length - foundCount();
    drawOverlay(ctx, VIEW_W, VIEW_H, 'The night wins this one', [
      `${missed} difference${missed === 1 ? '' : 's'} still hiding, circled in red.`,
      'Restarting rolls your score back to the level start.',
      `Score ${game.score}`,
    ], 'rgba(230, 57, 70, 0.85)');
  } else if (game.screen === 'won') {
    drawOverlay(ctx, VIEW_W, VIEW_H, 'Every lantern accounted for', [
      `Final score ${game.score}`,
      `Best combo ×${Math.max(game.bestCombo, 1)} · Misclicks ${game.misclicks} · Hints ${game.hintsUsed}`,
      'Six levels, one long night, nothing left hiding.',
    ]);
  }

  for (const button of currentButtons()) {
    drawButton(ctx, button, game.hoverButton === button.id);
  }

  ctx.save();
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(185, 207, 228, 0.75)';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Click either picture · Arrows + Enter mark · Tab swaps side · H hint · P pause · R restart',
    VIEW_W / 2,
    VIEW_H - 14,
  );
  ctx.restore();
}

// ----------------------------------------------------------------- loop

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

game.scene = buildLevel(0);
game.secondsLeft = game.scene.level.seconds;
announce('Twin Lanterns, a spot the difference game. Press Start the hunt.');
requestAnimationFrame(frame);

// A small handle for automated checks and curious consoles.
window.twinLanterns = { game, startRun, startLevel, markAt, useHint, LEVELS };
