// Painting for Twin Lanterns: every object in both panels is drawn here, in
// code, from the same item list — the right panel simply receives mutated
// items. Flat shapes, soft outlines, one style across all six scenes.

import { PANEL_W, PANEL_H } from './scenes.js';

const INK = 'rgba(18,22,44,0.55)';

function shape(ctx, fill) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  shape(ctx, fill);
}
function rect(ctx, x, y, w, h, fill) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  shape(ctx, fill);
}
function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
  shape(ctx, fill);
}
function line(ctx, x1, y1, x2, y2, color, w = 2.5) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// Panel backdrop: graded sky, two hill silhouettes, a ground band with a
// bright rim, and faint speckle so empty areas still have texture to scan.
export function drawBackdrop(ctx, level, ox, oy) {
  const g = ctx.createLinearGradient(0, oy, 0, oy + PANEL_H);
  g.addColorStop(0, level.sky[0]);
  g.addColorStop(0.55, level.sky[1]);
  g.addColorStop(1, level.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, PANEL_W, PANEL_H);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(ox, oy + 300);
  for (let x = 0; x <= PANEL_W; x += 40) ctx.lineTo(ox + x, oy + 268 + Math.sin(x * 0.021) * 26);
  ctx.lineTo(ox + PANEL_W, oy + PANEL_H);
  ctx.lineTo(ox, oy + PANEL_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = level.ground;
  ctx.fillRect(ox, oy + 318, PANEL_W, PANEL_H - 318);
  ctx.fillStyle = level.groundEdge;
  ctx.fillRect(ox, oy + 318, PANEL_W, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 67.3) % PANEL_W;
    const y = 330 + ((i * 41.7) % 118);
    ctx.fillRect(ox + x, oy + y, 3, 2);
  }
}

const PAINTERS = {
  house(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.72, -s * 0.1, s * 1.44, s * 1.05, it.color);
    tri(ctx, -s * 0.88, -s * 0.1, s * 0.88, -s * 0.1, 0, -s * 0.95, it.accent);
    rect(ctx, s * 0.42, -s * 1.02, s * 0.24, s * 0.5, '#8a5a44'); // chimney (flip shows)
    rect(ctx, -s * 0.18, s * 0.32, s * 0.36, s * 0.63, '#5b3a29');
    const lit = it.variant ? '#ffe9a3' : '#33415e';
    rect(ctx, -s * 0.58, s * 0.12, s * 0.3, s * 0.3, lit);
    rect(ctx, s * 0.3, s * 0.12, s * 0.3, s * 0.3, lit);
  },
  stall(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.8, s * 0.05, s * 1.6, s * 0.85, it.color);
    for (let i = 0; i < 4; i++) {
      const x = -s * 0.92 + i * s * 0.46;
      tri(ctx, x, -s * 0.15, x + s * 0.46, -s * 0.15, x + s * 0.23, -s * 0.72,
        (i + it.variant) % 2 ? it.accent : '#f4f1de');
    }
    line(ctx, s * 0.8, -s * 0.7, s * 0.8, -s * 1.25, '#5b3a29', 3);
    tri(ctx, s * 0.8, -s * 1.25, s * 0.8, -s * 0.95, s * 1.3, -s * 1.1, it.accent);
    circle(ctx, -s * 0.4, s * 0.45, s * 0.16, it.accent);
    circle(ctx, 0, s * 0.45, s * 0.16, '#ffd166');
    circle(ctx, s * 0.4, s * 0.45, s * 0.16, it.accent);
  },
  tower(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.42, -s * 0.55, s * 0.84, s * 1.5, it.color);
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.52, Math.PI, 0);
    shape(ctx, it.accent);
    rect(ctx, -s * 0.14, -s * 0.75, s * 0.28, s * 0.3, it.variant ? '#ffe9a3' : '#22304f');
    line(ctx, s * 0.2, -s * 0.95, s * 1.05, -s * 1.35, '#cdd7ff', s * 0.16); // telescope
    rect(ctx, -s * 0.16, s * 0.45, s * 0.32, s * 0.5, '#33415e');
  },
  tent(ctx, it) {
    const s = it.s;
    tri(ctx, -s, s * 0.85, s, s * 0.85, 0, -s * 0.85, it.color);
    if (it.variant) {
      tri(ctx, -s * 0.55, s * 0.85, -s * 0.18, s * 0.85, -s * 0.2, -s * 0.28, it.accent);
      tri(ctx, s * 0.2, s * 0.85, s * 0.58, s * 0.85, s * 0.22, -s * 0.3, it.accent);
    }
    tri(ctx, s * 0.05, s * 0.85, s * 0.52, s * 0.85, s * 0.28, s * 0.05, '#33415e'); // door
    line(ctx, 0, -s * 0.85, 0, -s * 1.2, '#5b3a29', 3);
    tri(ctx, 0, -s * 1.2, 0, -s * 0.95, s * 0.45, -s * 1.08, it.accent);
  },
  boat(ctx, it) {
    const s = it.s;
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.35); ctx.lineTo(s, s * 0.35);
    ctx.lineTo(s * 0.62, s * 0.9); ctx.lineTo(-s * 0.62, s * 0.9); ctx.closePath();
    shape(ctx, it.color);
    line(ctx, 0, s * 0.35, 0, -s * 1.05, '#5b3a29', 3.5);
    tri(ctx, 0, -s * 1.05, 0, s * 0.25, s * 0.85, s * 0.25, '#f4f1de');
    if (it.variant) tri(ctx, 0, -s * 0.55, 0, -s * 0.05, s * 0.45, -s * 0.05, it.accent);
    tri(ctx, 0, -s * 1.05, 0, -s * 0.8, -s * 0.45, -s * 0.93, it.accent);
    circle(ctx, -s * 0.4, s * 0.6, s * 0.11, '#ffe9a3');
    circle(ctx, s * 0.05, s * 0.6, s * 0.11, '#ffe9a3');
  },
  pine(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.12, s * 0.55, s * 0.24, s * 0.45, '#5b3a29');
    tri(ctx, -s * 0.85, s * 0.65, s * 0.85, s * 0.65, 0, -s * 0.15, it.color);
    tri(ctx, -s * 0.65, s * 0.15, s * 0.65, s * 0.15, 0, -s * 0.62, it.color);
    tri(ctx, -s * 0.42, -s * 0.3, s * 0.42, -s * 0.3, 0, -s * 1.05, it.color);
    if (it.variant) { // snow caps
      tri(ctx, -s * 0.2, -s * 0.72, s * 0.2, -s * 0.72, 0, -s * 1.05, '#ffffff');
      circle(ctx, -s * 0.4, s * 0.35, s * 0.1, '#ffffff');
      circle(ctx, s * 0.35, s * 0.5, s * 0.1, '#ffffff');
    }
  },
  roundtree(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.13, s * 0.25, s * 0.26, s * 0.75, '#6b4632');
    circle(ctx, 0, -s * 0.35, s * 0.72, it.color);
    circle(ctx, -s * 0.55, s * 0.05, s * 0.45, it.color);
    circle(ctx, s * 0.55, s * 0.05, s * 0.45, it.color);
    if (it.variant) {
      circle(ctx, -s * 0.35, -s * 0.5, s * 0.12, it.accent);
      circle(ctx, s * 0.3, -s * 0.2, s * 0.12, it.accent);
      circle(ctx, s * 0.05, s * 0.15, s * 0.12, it.accent);
    }
  },
  lantern(ctx, it) {
    const s = it.s;
    if (it.variant) {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.7);
      glow.addColorStop(0, 'rgba(255,220,130,0.55)');
      glow.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, s * 1.7, 0, Math.PI * 2); ctx.fill();
    }
    line(ctx, 0, -s * 1.35, 0, -s * 0.72, INK, 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.62, s * 0.78, 0, 0, Math.PI * 2);
    shape(ctx, it.color);
    line(ctx, -s * 0.62, -s * 0.28, s * 0.62, -s * 0.28, INK, 1.6);
    line(ctx, -s * 0.62, s * 0.28, s * 0.62, s * 0.28, INK, 1.6);
    rect(ctx, -s * 0.3, -s * 0.92, s * 0.6, s * 0.18, it.accent);
    line(ctx, s * 0.25, s * 0.78, s * 0.25, s * 1.15, it.accent, 3); // tassel
  },
  gift(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.72, -s * 0.35, s * 1.44, s * 1.15, it.color);
    rect(ctx, -s * 0.82, -s * 0.62, s * 1.64, s * 0.3, it.accent);
    if (it.variant) rect(ctx, -s * 0.13, -s * 0.62, s * 0.26, s * 1.42, it.accent);
    circle(ctx, -s * 0.28, -s * 0.85, s * 0.22, it.accent);
    circle(ctx, s * 0.28, -s * 0.85, s * 0.22, it.accent);
  },
  balloon(ctx, it) {
    const s = it.s;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.35, s * 0.66, s * 0.8, 0, 0, Math.PI * 2);
    shape(ctx, it.color);
    if (it.variant) {
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.35, s * 0.3, s * 0.8, 0, 0, Math.PI * 2);
      shape(ctx, it.accent);
    }
    tri(ctx, -s * 0.12, s * 0.48, s * 0.12, s * 0.48, 0, s * 0.68, it.color);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.68);
    ctx.quadraticCurveTo(s * 0.35, s * 0.95, s * 0.05, s * 1.3);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  },
  sign(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.1, -s * 0.2, s * 0.2, s * 1.15, '#6b4632');
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, -s * 0.95); ctx.lineTo(s * 0.45, -s * 0.95);
    ctx.lineTo(s * 0.95, -s * 0.55); ctx.lineTo(s * 0.45, -s * 0.15);
    ctx.lineTo(-s * 0.85, -s * 0.15); ctx.closePath();
    shape(ctx, it.color);
    circle(ctx, -s * 0.35, -s * 0.55, s * 0.17, it.variant ? it.accent : '#f4f1de');
  },
  mushroom(ctx, it) {
    const s = it.s;
    rect(ctx, -s * 0.24, -s * 0.05, s * 0.48, s * 0.8, '#f4ead8');
    ctx.beginPath();
    ctx.arc(0, -s * 0.05, s * 0.85, Math.PI, 0);
    ctx.closePath();
    shape(ctx, it.color);
    if (it.variant) {
      circle(ctx, -s * 0.4, -s * 0.45, s * 0.14, '#ffffff');
      circle(ctx, s * 0.25, -s * 0.62, s * 0.11, '#ffffff');
      circle(ctx, s * 0.5, -s * 0.28, s * 0.1, '#ffffff');
    }
  },
  snowman(ctx, it) {
    const s = it.s;
    circle(ctx, 0, s * 0.55, s * 0.62, '#f7fbff');
    circle(ctx, 0, -s * 0.35, s * 0.44, '#f7fbff');
    rect(ctx, -s * 0.42, -s * 0.18, s * 0.84, s * 0.2, it.variant ? it.accent : it.color);
    tri(ctx, 0, -s * 0.38, s * 0.55, -s * 0.3, 0, -s * 0.24, '#f28c28');
    circle(ctx, -s * 0.15, -s * 0.52, s * 0.06, '#22304f');
    line(ctx, s * 0.5, s * 0.35, s * 1.05, -s * 0.05, '#6b4632', 3.5); // raised arm
    circle(ctx, 0, s * 0.45, s * 0.07, '#22304f');
    circle(ctx, 0, s * 0.72, s * 0.07, '#22304f');
  },
  rock(ctx, it) {
    const s = it.s;
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.7); ctx.lineTo(-s * 0.55, -s * 0.35);
    ctx.lineTo(s * 0.15, -s * 0.75); ctx.lineTo(s * 0.85, -s * 0.1);
    ctx.lineTo(s, s * 0.7); ctx.closePath();
    shape(ctx, it.color);
    if (it.variant) line(ctx, -s * 0.1, -s * 0.5, s * 0.25, s * 0.35, INK, 2);
    circle(ctx, s * 0.45, -s * 0.45, s * 0.12, 'rgba(255,255,255,0.65)');
  },
  flower(ctx, it) {
    const s = it.s;
    line(ctx, 0, s * 0.15, 0, s * 1.0, '#2e7d46', 3.5);
    tri(ctx, 0, s * 0.65, s * 0.55, s * 0.45, 0, s * 0.9, '#3f9e57');
    const petals = it.variant ? 6 : 5;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
      circle(ctx, Math.cos(a) * s * 0.42, -s * 0.3 + Math.sin(a) * s * 0.42, s * 0.34, it.color);
    }
    circle(ctx, 0, -s * 0.3, s * 0.3, it.accent);
  },
  bush(ctx, it) {
    const s = it.s;
    circle(ctx, -s * 0.5, s * 0.25, s * 0.55, it.color);
    circle(ctx, s * 0.5, s * 0.25, s * 0.55, it.color);
    circle(ctx, 0, -s * 0.15, s * 0.68, it.color);
    if (it.variant) {
      circle(ctx, -s * 0.4, -s * 0.1, s * 0.12, it.accent);
      circle(ctx, s * 0.35, s * 0.2, s * 0.12, it.accent);
      circle(ctx, s * 0.05, -s * 0.45, s * 0.12, it.accent);
    }
  },
  star(ctx, it) {
    const s = it.s;
    const points = it.variant ? 5 : 4;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? s * 0.42 : s;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    shape(ctx, it.color);
  },
  moon(ctx, it) {
    const s = it.s;
    circle(ctx, 0, 0, s * 0.85, it.color);
    if (it.variant) { // crescent bite
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(s * 0.45, -s * 0.25, s * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      circle(ctx, -s * 0.3, -s * 0.2, s * 0.16, 'rgba(0,0,0,0.14)');
      circle(ctx, s * 0.25, s * 0.3, s * 0.12, 'rgba(0,0,0,0.14)');
    }
  },
  cloud(ctx, it) {
    const s = it.s;
    circle(ctx, -s * 0.55, s * 0.18, s * 0.48, '#f7fbff');
    circle(ctx, s * 0.55, s * 0.18, s * 0.48, '#f7fbff');
    circle(ctx, 0, -s * 0.15, s * 0.62, '#ffffff');
    rect(ctx, -s * 0.95, s * 0.05, s * 1.9, s * 0.5, '#f7fbff');
    if (it.variant) { // rain ticks
      line(ctx, -s * 0.5, s * 0.75, -s * 0.65, s * 1.05, '#8ecae6', 3);
      line(ctx, 0, s * 0.75, -s * 0.15, s * 1.05, '#8ecae6', 3);
      line(ctx, s * 0.5, s * 0.75, s * 0.35, s * 1.05, '#8ecae6', 3);
    }
  },
  bird(ctx, it) {
    const s = it.s;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.78, s * 0.5, -0.25, 0, Math.PI * 2);
    shape(ctx, it.color);
    circle(ctx, s * 0.68, -s * 0.38, s * 0.34, it.color);
    tri(ctx, s * 0.95, -s * 0.42, s * 1.35, -s * 0.3, s * 0.95, -s * 0.2, '#f28c28');
    circle(ctx, s * 0.75, -s * 0.45, s * 0.07, '#22304f');
    const wingY = it.variant ? -s * 0.85 : -s * 0.1; // wing raised or folded
    tri(ctx, -s * 0.25, -s * 0.15, s * 0.3, -s * 0.2, -s * 0.55, wingY, it.accent);
    tri(ctx, -s * 0.7, s * 0.05, -s * 1.2, -s * 0.25, -s * 1.15, s * 0.35, it.accent);
  },
};

// Draw one item at panel offset (ox, oy); flip mirrors it around its centre.
export function drawItem(ctx, item, ox, oy) {
  if (item.gone) return;
  const painter = PAINTERS[item.kind];
  if (!painter) return;
  ctx.save();
  ctx.translate(ox + item.x, oy + item.y);
  if (item.flip) ctx.scale(-1, 1);
  painter(ctx, item);
  ctx.restore();
}

export function drawPanel(ctx, scene, mutated, ox, oy) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, PANEL_W, PANEL_H);
  ctx.clip();
  drawBackdrop(ctx, scene.level, ox, oy);
  const items = mutated ? scene.mutated : scene.items;
  for (const item of items) drawItem(ctx, item, ox, oy);
  ctx.restore();
}
