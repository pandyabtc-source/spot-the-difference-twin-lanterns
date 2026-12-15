// Twin Lanterns — canvas painting.
//
// Everything is drawn with plain paths: no images, no fonts beyond the
// system stack. Each object kind has one painter; the `variant` flag
// toggles a detail (a stripe, a lit window, a scarf) in a way that can
// never accidentally match the other picture, and `flip` mirrors the
// lopsided kinds. The two panels share every painter, so the only way
// they can differ is a planted difference.

import { PANEL_W, PANEL_H, makeRng } from './scenes.js';

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function triangle(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// ------------------------------------------------------------------ kinds
// Painters receive the context already translated to the object centre
// and mirrored when flip is set. `s` is the object's half-size scale.

function paintLantern(ctx, o, s) {
  // Post, cap, glowing body, base. Variant adds a second stripe.
  ctx.fillStyle = '#3a2e28';
  ctx.fillRect(-2, -s * 1.15, 4, s * 2.3);
  triangle(ctx, -s * 0.62, -s * 0.72, s * 0.62, -s * 0.72, 0, -s * 1.18, o.accent);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.05);
  glow.addColorStop(0, 'rgba(255, 226, 150, 0.85)');
  glow.addColorStop(1, 'rgba(255, 226, 150, 0)');
  circle(ctx, 0, 0, s * 1.05, glow);
  roundedRect(ctx, -s * 0.5, -s * 0.72, s, s * 1.35, s * 0.3);
  ctx.fillStyle = o.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 18, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = o.accent;
  ctx.fillRect(-s * 0.5, -s * 0.12, s, s * 0.16);
  if (o.variant === 1) ctx.fillRect(-s * 0.5, s * 0.3, s, s * 0.16);
  circle(ctx, 0, -s * 0.05, s * 0.17, '#fff3c4');
}

function paintPine(ctx, o, s) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(-s * 0.09, s * 0.55, s * 0.18, s * 0.55);
  const tiers = o.variant === 1 ? 4 : 3;
  for (let i = 0; i < tiers; i++) {
    const w = s * (1.05 - i * 0.2);
    const y = s * 0.72 - i * s * 0.42;
    triangle(ctx, -w, y, w, y, 0, y - s * 0.78, i % 2 ? o.accent : o.color);
  }
  circle(ctx, 0, -s * 1.02, s * 0.11, '#f4f7fb');
}

function paintCabin(ctx, o, s) {
  ctx.fillStyle = o.color;
  ctx.fillRect(-s * 0.85, -s * 0.1, s * 1.7, s * 1.05);
  triangle(ctx, -s * 1.0, -s * 0.08, s * 1.0, -s * 0.08, 0, -s * 0.95, o.accent);
  ctx.fillStyle = '#f4f7fb';
  triangle(ctx, -s * 0.55, -s * 0.55, s * 0.55, -s * 0.55, 0, -s * 0.95, '#f4f7fb');
  // Door on one side, window on the other: mirroring is obvious.
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(s * 0.32, s * 0.28, s * 0.36, s * 0.67);
  circle(ctx, s * 0.6, s * 0.62, 2.4, '#e8c547');
  const lit = o.variant === 1;
  ctx.fillStyle = lit ? '#ffe29a' : '#22344d';
  ctx.fillRect(-s * 0.62, s * 0.18, s * 0.42, s * 0.42);
  ctx.strokeStyle = '#4a3226';
  ctx.lineWidth = 2;
  ctx.strokeRect(-s * 0.62, s * 0.18, s * 0.42, s * 0.42);
  ctx.beginPath();
  ctx.moveTo(-s * 0.41, s * 0.18);
  ctx.lineTo(-s * 0.41, s * 0.6);
  ctx.stroke();
  // Chimney with a curl of smoke.
  ctx.fillStyle = '#6b4a38';
  ctx.fillRect(s * 0.45, -s * 0.92, s * 0.24, s * 0.5);
  circle(ctx, s * 0.62, -s * 1.08, s * 0.16, 'rgba(240, 245, 250, 0.8)');
  circle(ctx, s * 0.8, -s * 1.28, s * 0.22, 'rgba(240, 245, 250, 0.55)');
}

function paintBoat(ctx, o, s) {
  // Hull, mast, sail. The sail leans one way; flip turns the boat round.
  ctx.beginPath();
  ctx.moveTo(-s * 1.05, s * 0.35);
  ctx.lineTo(s * 1.05, s * 0.35);
  ctx.lineTo(s * 0.72, s * 0.85);
  ctx.lineTo(-s * 0.72, s * 0.85);
  ctx.closePath();
  ctx.fillStyle = o.color;
  ctx.fill();
  ctx.fillStyle = o.accent;
  ctx.fillRect(-s * 1.05, s * 0.22, s * 2.1, s * 0.15);
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(-2, -s * 1.15, 4, s * 1.4);
  triangle(ctx, 3, -s * 1.12, 3, s * 0.15, s * 0.88, s * 0.15, '#f6f1e3');
  triangle(ctx, -3, -s * 0.95, -3, s * 0.15, -s * 0.6, s * 0.15, o.accent);
  if (o.variant === 1) circle(ctx, s * 0.34, -s * 0.42, s * 0.14, o.color);
  triangle(ctx, 2, -s * 1.15, s * 0.42, -s * 1.02, 2, -s * 0.9, o.color);
}

function paintBuoy(ctx, o, s) {
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, s * 0.8);
  ctx.lineTo(s * 0.55, s * 0.8);
  ctx.lineTo(s * 0.3, -s * 0.35);
  ctx.lineTo(-s * 0.3, -s * 0.35);
  ctx.closePath();
  ctx.fillStyle = o.color;
  ctx.fill();
  ctx.fillStyle = '#f6f1e3';
  ctx.fillRect(-s * 0.44, s * 0.18, s * 0.88, s * 0.24);
  if (o.variant === 1) ctx.fillRect(-s * 0.36, -s * 0.18, s * 0.72, s * 0.18);
  ctx.fillStyle = o.accent;
  ctx.fillRect(-2, -s * 0.85, 4, s * 0.52);
  circle(ctx, 0, -s * 0.95, s * 0.17, '#ffe29a');
  ctx.strokeStyle = 'rgba(190, 225, 245, 0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.92, s * 0.85, s * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function paintSnowman(ctx, o, s) {
  circle(ctx, 0, s * 0.55, s * 0.62, '#f7fafc');
  circle(ctx, 0, -s * 0.32, s * 0.44, '#ffffff');
  // Scarf: colour is the accent, tails show only in variant 1. The two
  // pictures can never share both, so the toggle always reads.
  ctx.fillStyle = o.accent;
  roundedRect(ctx, -s * 0.46, -s * 0.06, s * 0.92, s * 0.24, s * 0.1);
  ctx.fill();
  if (o.variant === 1) {
    ctx.fillRect(s * 0.18, s * 0.14, s * 0.24, s * 0.62);
    ctx.fillStyle = o.color;
    ctx.fillRect(s * 0.18, s * 0.62, s * 0.24, s * 0.12);
  }
  circle(ctx, -s * 0.15, -s * 0.42, 2.6, '#22344d');
  circle(ctx, s * 0.15, -s * 0.42, 2.6, '#22344d');
  triangle(ctx, 0, -s * 0.34, s * 0.42, -s * 0.27, 0, -s * 0.2, '#e07a3f');
  circle(ctx, 0, s * 0.42, 3, o.color);
  circle(ctx, 0, s * 0.68, 3, o.color);
  ctx.strokeStyle = '#6b4a38';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, s * 0.3);
  ctx.lineTo(-s * 1.0, -s * 0.05);
  ctx.moveTo(s * 0.5, s * 0.3);
  ctx.lineTo(s * 1.0, -s * 0.18);
  ctx.stroke();
}

function paintSign(ctx, o, s) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(-3, -s * 0.2, 6, s * 1.3);
  // Arrow board pointing one way; the dot sits at the tail. Mirroring
  // flips both, and the dot colour is the accent — never the board.
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, -s * 0.95);
  ctx.lineTo(s * 0.55, -s * 0.95);
  ctx.lineTo(s * 1.05, -s * 0.55);
  ctx.lineTo(s * 0.55, -s * 0.15);
  ctx.lineTo(-s * 0.95, -s * 0.15);
  ctx.closePath();
  ctx.fillStyle = o.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 18, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  circle(ctx, -s * 0.62, -s * 0.55, s * 0.17, o.variant === 1 ? '#ffffff' : o.accent);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-s * 0.3, -s * 0.66, s * 0.62, s * 0.1);
  ctx.fillRect(-s * 0.3, -s * 0.44, s * 0.44, s * 0.1);
}

function paintCrate(ctx, o, s) {
  ctx.fillStyle = o.color;
  ctx.fillRect(-s * 0.75, -s * 0.55, s * 1.5, s * 1.25);
  ctx.strokeStyle = 'rgba(40, 26, 18, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-s * 0.75, -s * 0.55, s * 1.5, s * 1.25);
  ctx.beginPath();
  ctx.moveTo(-s * 0.75, -s * 0.55);
  ctx.lineTo(s * 0.75, s * 0.7);
  ctx.moveTo(s * 0.75, -s * 0.55);
  ctx.lineTo(-s * 0.75, s * 0.7);
  ctx.stroke();
  ctx.fillStyle = o.accent;
  ctx.fillRect(-s * 0.75, -s * 0.55, s * 1.5, s * 0.2);
  if (o.variant === 1) circle(ctx, 0, s * 0.08, s * 0.2, '#f6f1e3');
  // Snow cap.
  roundedRect(ctx, -s * 0.8, -s * 0.72, s * 1.6, s * 0.22, s * 0.1);
  ctx.fillStyle = '#f4f7fb';
  ctx.fill();
}

function paintTent(ctx, o, s) {
  triangle(ctx, -s * 1.0, s * 0.85, s * 1.0, s * 0.85, 0, -s * 0.9, o.color);
  triangle(ctx, -s * 0.34, s * 0.85, s * 0.34, s * 0.85, 0, -s * 0.28, '#2c1e16');
  ctx.strokeStyle = o.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.9);
  ctx.lineTo(-s * 1.0, s * 0.85);
  ctx.moveTo(0, -s * 0.9);
  ctx.lineTo(s * 1.0, s * 0.85);
  ctx.stroke();
  // Flag on the peak, flying one way.
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(-1.5, -s * 1.35, 3, s * 0.5);
  triangle(ctx, 2, -s * 1.35, s * 0.55, -s * 1.2, 2, -s * 1.05, o.accent);
  if (o.variant === 1) circle(ctx, -s * 0.52, s * 0.3, s * 0.13, '#ffe29a');
}

function paintSled(ctx, o, s) {
  // Runners curl up at the front; gifts ride on top.
  ctx.strokeStyle = o.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-s * 1.05, s * 0.72);
  ctx.lineTo(s * 0.75, s * 0.72);
  ctx.quadraticCurveTo(s * 1.15, s * 0.72, s * 1.12, s * 0.3);
  ctx.stroke();
  ctx.fillStyle = o.color;
  ctx.fillRect(-s * 0.95, s * 0.42, s * 1.85, s * 0.16);
  ctx.fillRect(-s * 0.7, s * 0.58, s * 0.12, s * 0.16);
  ctx.fillRect(s * 0.45, s * 0.58, s * 0.12, s * 0.16);
  // Two parcels; variant swaps which one is on top.
  const big = o.variant === 1 ? o.accent : o.color;
  const small = o.variant === 1 ? o.color : o.accent;
  ctx.fillStyle = big;
  ctx.fillRect(-s * 0.72, -s * 0.28, s * 0.78, s * 0.7);
  ctx.fillStyle = small;
  ctx.fillRect(s * 0.12, -s * 0.05, s * 0.6, s * 0.47);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-s * 0.4, -s * 0.28, s * 0.13, s * 0.7);
  ctx.fillRect(s * 0.36, -s * 0.05, s * 0.11, s * 0.47);
}

function paintStar(ctx, o, s) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s * 0.85 : s * 0.38;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = o.variant === 1 ? o.accent : o.color;
  ctx.fill();
  circle(ctx, 0, 0, s * 0.16, '#fff8dd');
}

function paintMoon(ctx, o, s) {
  circle(ctx, 0, 0, s * 0.8, o.color);
  // Craters; variant adds a companion star on one side.
  circle(ctx, -s * 0.25, -s * 0.2, s * 0.16, 'rgba(120, 100, 60, 0.35)');
  circle(ctx, s * 0.3, s * 0.32, s * 0.12, 'rgba(120, 100, 60, 0.35)');
  circle(ctx, s * 0.12, -s * 0.45, s * 0.09, 'rgba(120, 100, 60, 0.3)');
  if (o.variant === 1) {
    ctx.save();
    ctx.translate(s * 1.05, -s * 0.55);
    paintStar(ctx, { ...o, variant: 0, color: o.accent }, s * 0.42);
    ctx.restore();
  }
}

const PAINTERS = {
  lantern: paintLantern,
  pine: paintPine,
  cabin: paintCabin,
  boat: paintBoat,
  buoy: paintBuoy,
  snowman: paintSnowman,
  sign: paintSign,
  crate: paintCrate,
  tent: paintTent,
  sled: paintSled,
  star: paintStar,
  moon: paintMoon,
};

export function drawObject(ctx, object) {
  const painter = PAINTERS[object.kind] || paintCrate;
  ctx.save();
  ctx.translate(object.x, object.y);
  if (object.flip) ctx.scale(-1, 1);
  // Soft contact shadow for things standing on the snow.
  if (object.kind !== 'star' && object.kind !== 'moon') {
    ctx.beginPath();
    ctx.ellipse(0, object.size * 0.95, object.size * 0.85, object.size * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30, 50, 80, 0.18)';
    ctx.fill();
  }
  painter(ctx, object, object.size);
  ctx.restore();
}

// ------------------------------------------------------------- backdrop

function drawBackdrop(ctx, level, seedSalt) {
  const sky = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  sky.addColorStop(0, level.sky[0]);
  sky.addColorStop(0.55, level.sky[1]);
  sky.addColorStop(1, level.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);

  // Aurora ribbons, seeded so both panels wear the same sky.
  const rng = makeRng(level.seed ^ seedSalt);
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const baseY = 40 + band * 34;
    ctx.moveTo(-20, baseY + 30);
    for (let x = 0; x <= PANEL_W; x += 60) {
      ctx.quadraticCurveTo(x + 30, baseY - 26 + rng() * 30, x + 60, baseY + rng() * 22);
    }
    ctx.lineTo(PANEL_W + 20, baseY + 66);
    ctx.lineTo(-20, baseY + 84);
    ctx.closePath();
    ctx.fillStyle = level.aurora;
    ctx.fill();
  }

  // Background stars, same seed both sides.
  const starRng = makeRng(level.seed ^ 0x57a2);
  for (let i = 0; i < 90; i++) {
    const x = starRng() * PANEL_W;
    const y = starRng() * 300;
    const r = 0.7 + starRng() * 1.5;
    ctx.globalAlpha = 0.35 + starRng() * 0.6;
    circle(ctx, x, y, r, '#ffffff');
  }
  ctx.globalAlpha = 1;

  // Distant ridge, then the snowfield everything stands on.
  const ridgeRng = makeRng(level.seed ^ 0x21d6e);
  ctx.beginPath();
  ctx.moveTo(0, 300);
  for (let x = 0; x <= PANEL_W; x += 50) {
    ctx.lineTo(x, 268 + ridgeRng() * 44);
  }
  ctx.lineTo(PANEL_W, PANEL_H);
  ctx.lineTo(0, PANEL_H);
  ctx.closePath();
  ctx.fillStyle = 'rgba(160, 190, 220, 0.5)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 356);
  ctx.quadraticCurveTo(PANEL_W * 0.3, 330, PANEL_W * 0.55, 352);
  ctx.quadraticCurveTo(PANEL_W * 0.8, 372, PANEL_W, 348);
  ctx.lineTo(PANEL_W, PANEL_H);
  ctx.lineTo(0, PANEL_H);
  ctx.closePath();
  ctx.fillStyle = level.ground;
  ctx.fill();

  // Falling snow specks on the ground, seeded alike.
  const snowRng = makeRng(level.seed ^ 0x5907);
  for (let i = 0; i < 60; i++) {
    const x = snowRng() * PANEL_W;
    const y = 360 + snowRng() * (PANEL_H - 370);
    ctx.globalAlpha = 0.25 + snowRng() * 0.4;
    circle(ctx, x, y, 1 + snowRng() * 2, '#ffffff');
  }
  ctx.globalAlpha = 1;
}

// One picture: backdrop, objects back to front, then the frame.
export function drawPanel(ctx, level, objects, ox, oy) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.beginPath();
  ctx.rect(0, 0, PANEL_W, PANEL_H);
  ctx.clip();
  drawBackdrop(ctx, level, 0);
  for (const object of objects) drawObject(ctx, object);
  ctx.restore();
  ctx.strokeStyle = 'rgba(220, 235, 250, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox + 1, oy + 1, PANEL_W - 2, PANEL_H - 2);
}

// --------------------------------------------------------------- markers

export function drawFoundRing(ctx, x, y, r, pulse) {
  ctx.save();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = 'rgba(255, 210, 63, 0.8)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(x, y, r + Math.sin(pulse * 6) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawMissedRing(ctx, x, y, r) {
  ctx.save();
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawHintRing(ctx, x, y, r, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.95)';
  ctx.lineWidth = 3;
  const grow = (t % 1) * 16;
  ctx.globalAlpha = 1 - (t % 1) * 0.7;
  ctx.beginPath();
  ctx.arc(x, y, r + grow, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawMisclick(ctx, x, y, age) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age * 1.6);
  ctx.strokeStyle = '#ff5c5c';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const s = 11;
  ctx.beginPath();
  ctx.moveTo(x - s, y - s);
  ctx.lineTo(x + s, y + s);
  ctx.moveTo(x + s, y - s);
  ctx.lineTo(x - s, y + s);
  ctx.stroke();
  ctx.restore();
}

export function drawMagnifier(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 18);
  ctx.lineTo(x + 34, y + 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------- HUD

export function drawButton(ctx, button, hovered) {
  const { x, y, w, h, label, disabled } = button;
  ctx.save();
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = disabled ? 'rgba(70, 85, 110, 0.55)' : hovered ? '#2e6da4' : '#1f4d73';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 235, 250, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = disabled ? 'rgba(220,230,240,0.5)' : '#f2f7fc';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function drawHud(ctx, view) {
  const { width, levelName, levelIndex, levelTotal, found, total, secondsLeft, score, combo, urgent } = view;
  ctx.save();
  ctx.fillStyle = '#eaf2fa';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('Twin Lanterns', 24, 34);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = '#b9cfe4';
  ctx.fillText(`Level ${levelIndex + 1}/${levelTotal} · ${levelName}`, 24, 62);

  ctx.textAlign = 'center';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillStyle = urgent ? '#ff6b6b' : '#eaf2fa';
  const mm = Math.floor(secondsLeft / 60);
  const ss = String(Math.floor(secondsLeft % 60)).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, width / 2, 38);
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = '#b9cfe4';
  ctx.fillText(`Found ${found} / ${total}`, width / 2, 64);

  ctx.textAlign = 'right';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(String(score), width - 24, 34);
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = '#b9cfe4';
  ctx.fillText(combo > 1 ? `Combo ×${combo}` : 'Score', width - 24, 62);
  ctx.restore();
}

export function drawOverlay(ctx, width, height, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 28, 0.72)';
  ctx.fillRect(0, 0, width, height);
  const boxW = Math.min(560, width - 80);
  const boxH = 150 + lines.length * 30;
  const x = (width - boxW) / 2;
  const y = (height - boxH) / 2 - 30;
  roundedRect(ctx, x, y, boxW, boxH, 18);
  ctx.fillStyle = 'rgba(16, 34, 58, 0.96)';
  ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255, 210, 63, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f7fc';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(title, width / 2, y + 52);
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillStyle = '#c4d6ea';
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, y + 104 + i * 30);
  });
  ctx.restore();
  return { x, y, w: boxW, h: boxH };
}
