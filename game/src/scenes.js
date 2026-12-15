// Scene recipes and difference planting for Twin Lanterns.
//
// A scene is a list of painted objects ("items") inside one 560x460 panel.
// The left panel draws the items as generated; the right panel draws the same
// list with a handful of items mutated — recolored, vanished, resized,
// flipped, re-patterned or nudged. Those mutations are the differences the
// player hunts. Generation is seeded, so every level is reproducible.

import { makeRng, range, int, pick, shuffle } from './rng.js';

export const PANEL_W = 560;
export const PANEL_H = 460;

// Six postcard scenes. Later levels pack more objects, hide more differences,
// allow less time, and lean on subtler mutations (see SUBTLE below).
export const LEVELS = [
  {
    name: 'Aurora Harbor',
    sky: ['#16264f', '#2b4a7a', '#7fb2c9'],
    ground: '#274b5e', groundEdge: '#e8f2f4',
    kinds: ['house', 'boat', 'lantern', 'pine', 'star', 'moon', 'cloud', 'bird'],
    palette: ['#e4572e', '#f2a541', '#d1495b', '#30638e', '#7fb069', '#f4f1de'],
    objects: 26, differences: 5, seconds: 150,
  },
  {
    name: 'Lantern Market',
    sky: ['#2d1b4e', '#5b2a6e', '#c65d7b'],
    ground: '#4a2c50', groundEdge: '#f7d6c4',
    kinds: ['stall', 'lantern', 'gift', 'balloon', 'sign', 'star', 'house', 'bird'],
    palette: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#f4f1de'],
    objects: 32, differences: 6, seconds: 150,
  },
  {
    name: 'Pine Camp',
    sky: ['#0f2e3d', '#1d5c63', '#a8dadc'],
    ground: '#e9f5ec', groundEdge: '#ffffff',
    kinds: ['tent', 'pine', 'mushroom', 'lantern', 'snowman', 'rock', 'star', 'cloud'],
    palette: ['#e4572e', '#f2a541', '#2a9d8f', '#264653', '#e9c46a', '#f4f1de'],
    objects: 36, differences: 7, seconds: 140,
  },
  {
    name: 'Observatory Hill',
    sky: ['#0b1026', '#1e2a5a', '#4a5aa8'],
    ground: '#232c52', groundEdge: '#cdd7ff',
    kinds: ['tower', 'pine', 'star', 'moon', 'bird', 'lantern', 'rock', 'cloud'],
    palette: ['#ffd166', '#ef476f', '#8ecae6', '#f4f1de', '#90e0a8', '#f78c6b'],
    objects: 42, differences: 8, seconds: 140,
  },
  {
    name: 'Bloom Garden',
    sky: ['#7ec8e3', '#bfe8f5', '#fdf6d8'],
    ground: '#5da85f', groundEdge: '#dff2c2',
    kinds: ['flower', 'bush', 'mushroom', 'bird', 'balloon', 'roundtree', 'sign', 'cloud'],
    palette: ['#ef476f', '#ffd166', '#9b5de5', '#00bbf9', '#f15bb5', '#fee440'],
    objects: 48, differences: 9, seconds: 130,
  },
  {
    name: 'Midnight Station',
    sky: ['#10142e', '#26306b', '#5a6bb0'],
    ground: '#2e3557', groundEdge: '#dfe6ff',
    kinds: ['house', 'lantern', 'gift', 'sign', 'snowman', 'star', 'stall', 'pine'],
    palette: ['#e4572e', '#ffd166', '#06d6a0', '#ef476f', '#8ecae6', '#f4f1de'],
    objects: 54, differences: 10, seconds: 130,
  },
];

const SKY_KINDS = new Set(['star', 'moon', 'cloud', 'bird', 'balloon']);
const BIG_KINDS = new Set(['house', 'stall', 'tower', 'tent', 'boat', 'roundtree']);
// Mutations that stay fair when small; early levels use the loud ones too.
const LOUD = ['vanish', 'resize', 'recolor', 'flip'];
const SUBTLE = ['recolor', 'variant', 'shift', 'flip', 'resize'];

function placeItems(rng, level) {
  const items = [];
  let guard = 0;
  while (items.length < level.objects && guard++ < 4000) {
    const kind = pick(rng, level.kinds);
    const big = BIG_KINDS.has(kind);
    const s = big ? range(rng, 34, 52) : range(rng, 15, 30);
    const sky = SKY_KINDS.has(kind);
    const x = range(rng, 46, PANEL_W - 46);
    const y = sky ? range(rng, 42, 185) : range(rng, 215, PANEL_H - 48);
    // Keep objects readable: nothing sits on top of a neighbour.
    const clear = items.every((o) => {
      const dx = o.x - x, dy = o.y - y;
      const need = (o.s + s) * (big || BIG_KINDS.has(o.kind) ? 1.05 : 0.92);
      return dx * dx + dy * dy > need * need;
    });
    if (!clear) continue;
    items.push({
      kind, x, y, s,
      color: pick(rng, level.palette),
      accent: pick(rng, level.palette),
      flip: rng() < 0.5,
      variant: int(rng, 0, 1),
      layer: sky ? 0 : 1,
    });
  }
  return items.sort((a, b) => a.layer - b.layer || a.y - b.y);
}

// Fairness guard: a mutation must be visible on the object it touches.
// Symmetric objects (a star, a gift box) cannot be "flipped", and objects
// painted in fixed colours (a cloud, a snowman's body) cannot be "recolored".
const NO_FLIP = new Set(['star', 'gift', 'mushroom', 'bush', 'pine', 'roundtree', 'cloud']);
const NO_RECOLOR = new Set(['cloud', 'snowman']);

function mutate(rng, item, level, levelIndex) {
  let pool = levelIndex < 2 ? LOUD.concat(SUBTLE) : SUBTLE.concat(SUBTLE, LOUD);
  if (NO_FLIP.has(item.kind)) pool = pool.filter((m) => m !== 'flip');
  if (NO_RECOLOR.has(item.kind)) pool = pool.filter((m) => m !== 'recolor');
  // A variant toggle that swaps between two identical colours is invisible:
  // the sign dot and stall awning alternate accent with #f4f1de, and the
  // snowman scarf alternates accent with the item colour.
  const variantInvisible =
    ((item.kind === 'sign' || item.kind === 'stall') && item.accent === '#f4f1de') ||
    (item.kind === 'snowman' && item.accent === item.color);
  if (variantInvisible) pool = pool.filter((m) => m !== 'variant');
  const kind = pick(rng, pool);
  const copy = { ...item };
  let cx = item.x, cy = item.y;
  if (kind === 'vanish') copy.gone = true;
  else if (kind === 'resize') copy.s = item.s * (rng() < 0.5 ? 1.38 : 0.68);
  else if (kind === 'flip') copy.flip = !item.flip;
  else if (kind === 'variant') copy.variant = item.variant ? 0 : 1;
  else if (kind === 'shift') {
    // Shift toward whichever side has room, so the panel edge clamp can
    // never eat the displacement (items sit at x in [46, PANEL_W-46]).
    let dx = (rng() < 0.5 ? -1 : 1) * range(rng, 18, 30);
    if (item.x + dx < 40 || item.x + dx > PANEL_W - 40) dx = -dx;
    copy.x = item.x + dx;
    cx = (item.x + copy.x) / 2;
  } else { // recolor: a clearly different palette colour, never its twin
    const others = level.palette.filter((c) => c !== item.color);
    copy.color = pick(rng, others);
  }
  return { copy, difference: { x: cx, y: cy, r: Math.max(30, item.s * 1.05), kind, found: false } };
}

// Build one level: original items, mutated items, and the difference list.
// Chosen difference sites are kept apart so markers never overlap.
export function buildLevel(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 13);
  const items = placeItems(rng, level);
  const candidates = shuffle(rng, items.map((_, i) => i));
  const chosen = [];
  // Prefer widely spaced sites, but relax the spacing rather than plant
  // fewer differences than the level promises.
  for (const spacing of [92, 76, 60, 44, 0]) {
    for (const i of candidates) {
      if (chosen.length >= level.differences) break;
      if (chosen.includes(i)) continue;
      const it = items[i];
      if (chosen.every((j) => Math.hypot(items[j].x - it.x, items[j].y - it.y) > spacing)) chosen.push(i);
    }
    if (chosen.length >= level.differences) break;
  }
  const mutated = items.map((it) => ({ ...it }));
  const differences = [];
  for (const i of chosen) {
    const { copy, difference } = mutate(rng, items[i], level, levelIndex);
    mutated[i] = copy;
    differences.push(difference);
  }
  return { level, items, mutated, differences };
}
