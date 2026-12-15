// Twin Lanterns — level definitions and seeded scene generation.
//
// Every level is built from a fixed seed, so the two pictures a player
// compares are identical on every load and every machine. The left picture
// is the reference; the right picture is a clone with a handful of planted
// differences. Each difference is checked while it is planted: a recolour
// must actually change the colour, a shift must actually move the object
// by a visible amount, and the level is not handed back until it holds
// exactly the number of differences its label promises.

export const PANEL_W = 600;
export const PANEL_H = 540;

// Six stops on one polar night, harbour to station. Objects get denser,
// differences more numerous, and the clock a little less generous.
export const LEVELS = [
  {
    name: 'Aurora Harbor',
    seed: 0x1a2b3c4d,
    objects: 26,
    differences: 5,
    seconds: 150,
    sky: ['#0b1e3a', '#123a5e', '#1d5f7a'],
    ground: '#dfe9f2',
    aurora: 'rgba(94, 234, 180, 0.35)',
    palette: ['#e4572e', '#f2a541', '#2e86ab', '#7fb069', '#e8c547', '#c7519c'],
    kinds: ['lantern', 'boat', 'buoy', 'crate', 'pine', 'star', 'sign'],
  },
  {
    name: 'Frozen Market',
    seed: 0x2b3c4d5e,
    objects: 32,
    differences: 6,
    seconds: 146,
    sky: ['#101c3f', '#1b2f63', '#274b8f'],
    ground: '#e6ecf5',
    aurora: 'rgba(120, 200, 255, 0.30)',
    palette: ['#d1495b', '#eda83a', '#30638e', '#3e8914', '#f4d35e', '#8e6cc8'],
    kinds: ['lantern', 'tent', 'crate', 'sign', 'snowman', 'pine', 'star'],
  },
  {
    name: 'Pinewood Camp',
    seed: 0x3c4d5e6f,
    objects: 38,
    differences: 7,
    seconds: 142,
    sky: ['#0a2432', '#123f4d', '#1a5c5c'],
    ground: '#e2eee9',
    aurora: 'rgba(110, 255, 200, 0.28)',
    palette: ['#e07a3f', '#f2c14e', '#3f7cac', '#5da85f', '#d64550', '#9b7ede'],
    kinds: ['pine', 'tent', 'lantern', 'sled', 'crate', 'snowman', 'moon'],
  },
  {
    name: 'Lantern Row',
    seed: 0x4d5e6f70,
    objects: 43,
    differences: 8,
    seconds: 138,
    sky: ['#1c1440', '#2c1e5e', '#46307d'],
    ground: '#e8e4f2',
    aurora: 'rgba(200, 150, 255, 0.30)',
    palette: ['#f25c54', '#f7b267', '#4ea5d9', '#7bc96f', '#ffd23f', '#c77dff'],
    kinds: ['lantern', 'sign', 'cabin', 'crate', 'pine', 'star', 'sled'],
  },
  {
    name: 'Icebound Village',
    seed: 0x5e6f7081,
    objects: 48,
    differences: 9,
    seconds: 134,
    sky: ['#0d1b33', '#17335c', '#1f4d73'],
    ground: '#eef3f8',
    aurora: 'rgba(90, 220, 230, 0.32)',
    palette: ['#e4572e', '#f2a541', '#2e86ab', '#6ab04c', '#e8c547', '#b565a7'],
    kinds: ['cabin', 'snowman', 'lantern', 'pine', 'sled', 'sign', 'moon'],
  },
  {
    name: 'Midnight Station',
    seed: 0x6f708192,
    objects: 54,
    differences: 10,
    seconds: 130,
    sky: ['#070f24', '#101f42', '#1a3260'],
    ground: '#e4eaf4',
    aurora: 'rgba(140, 240, 190, 0.26)',
    palette: ['#e63946', '#f4a259', '#457b9d', '#5a9367', '#e9c46a', '#9d6bc2'],
    kinds: ['lantern', 'sign', 'crate', 'cabin', 'pine', 'star', 'buoy', 'sled'],
  },
];

// Kinds whose silhouette is lopsided enough that mirroring reads clearly.
const FLIPPABLE = new Set(['boat', 'sign', 'sled', 'tent', 'cabin']);

// mulberry32: tiny, fast, and good enough for scattering lanterns.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffled(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Scatter objects on a jittered grid so nothing overlaps badly even at
// fifty-four pieces. The top strip stays sky: stars and moons live there,
// everything else stands on the snow.
function scatterObjects(level, rng) {
  const objects = [];
  const cols = Math.ceil(Math.sqrt(level.objects * (PANEL_W / PANEL_H)));
  const rows = Math.ceil(level.objects / cols);
  const cellW = PANEL_W / cols;
  const cellH = PANEL_H / rows;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) cells.push([c, r]);
  }
  const order = shuffled(rng, cells).slice(0, level.objects);
  order.forEach(([c, r], i) => {
    const kind = pick(rng, level.kinds);
    const skyKind = kind === 'star' || kind === 'moon';
    const size = 20 + rng() * 22;
    let x = (c + 0.5) * cellW + (rng() - 0.5) * cellW * 0.45;
    let y = (r + 0.5) * cellH + (rng() - 0.5) * cellH * 0.45;
    if (skyKind) y = 36 + rng() * 130;
    else y = Math.max(y, 190);
    x = Math.min(Math.max(x, 34), PANEL_W - 34);
    y = Math.min(Math.max(y, 30), PANEL_H - 30);
    const color = pick(rng, level.palette);
    let accent = pick(rng, level.palette);
    if (accent === color) accent = level.palette[(level.palette.indexOf(color) + 2) % level.palette.length];
    objects.push({
      id: i,
      kind,
      x: Math.round(x),
      y: Math.round(y),
      size: Math.round(size),
      color,
      accent,
      flip: rng() < 0.5,
      variant: rng() < 0.5 ? 0 : 1,
      layer: Math.round(y),
    });
  });
  objects.sort((a, b) => a.layer - b.layer);
  return objects;
}

const DIFF_TYPES = ['recolor', 'remove', 'shift', 'variant', 'flip'];

// Try to plant one difference of the given type on the given object.
// Returns the difference record, or null when this object cannot carry
// that type visibly (a symmetric kind cannot flip, a shift that the
// panel edge would swallow does not count, and so on).
function plantDifference(level, rng, object, type, rightById) {
  const twin = rightById.get(object.id);
  if (!twin) return null;
  const base = {
    objectId: object.id,
    type,
    x: object.x,
    y: object.y,
    r: Math.max(30, object.size * 1.15),
    found: false,
  };
  if (type === 'recolor') {
    const choices = level.palette.filter((c) => c !== object.color && c !== object.accent);
    if (choices.length === 0) return null;
    twin.color = pick(rng, choices);
    if (twin.color === object.color) return null;
    return base;
  }
  if (type === 'remove') {
    rightById.delete(object.id);
    return base;
  }
  if (type === 'shift') {
    // Move toward the panel centre so the edge never eats the shift.
    const magnitude = 20 + rng() * 9;
    const dirX = object.x < PANEL_W / 2 ? 1 : -1;
    const dirY = object.y < PANEL_H / 2 ? 0.45 : -0.45;
    const nx = Math.round(object.x + dirX * magnitude);
    const ny = Math.round(object.y + dirY * magnitude);
    const moved = Math.hypot(nx - object.x, ny - object.y);
    if (moved < 18) return null;
    twin.x = nx;
    twin.y = ny;
    base.x = Math.round((object.x + nx) / 2);
    base.y = Math.round((object.y + ny) / 2);
    base.r = Math.max(38, object.size * 1.15 + moved / 2);
    base.moved = Math.round(moved);
    return base;
  }
  if (type === 'variant') {
    // Detail toggle: stripe count, scarf colour, window lit or dark.
    // The renderer guarantees the two variants never look alike.
    twin.variant = object.variant === 0 ? 1 : 0;
    return base;
  }
  if (type === 'flip') {
    if (!FLIPPABLE.has(object.kind)) return null;
    twin.flip = !object.flip;
    return base;
  }
  return null;
}

// Build one level: reference objects, altered twins, difference records.
// Differences keep a respectful distance from each other; if the strict
// spacing cannot fit the promised count, the spacing relaxes in steps
// rather than the level quietly shipping short.
export function buildLevel(index) {
  const level = LEVELS[index];
  const rng = makeRng(level.seed);
  const left = scatterObjects(level, rng);
  const rightById = new Map(left.map((o) => [o.id, { ...o }]));
  const candidates = shuffled(rng, left.slice());
  const types = shuffled(rng, DIFF_TYPES);
  const differences = [];
  const used = new Set();

  for (const spacing of [112, 92, 72, 52, 0]) {
    for (const object of candidates) {
      if (differences.length >= level.differences) break;
      if (used.has(object.id)) continue;
      const farEnough = differences.every(
        (d) => Math.hypot(d.x - object.x, d.y - object.y) >= spacing,
      );
      if (!farEnough) continue;
      // Rotate through the type list so a level mixes its tricks, but
      // fall back to any type this object can carry.
      const start = differences.length % types.length;
      let planted = null;
      for (let k = 0; k < types.length && !planted; k++) {
        planted = plantDifference(level, rng, object, types[(start + k) % types.length], rightById);
      }
      if (planted) {
        planted.id = differences.length;
        differences.push(planted);
        used.add(object.id);
      }
    }
    if (differences.length >= level.differences) break;
  }

  const right = [...rightById.values()].sort((a, b) => a.layer - b.layer);
  return { index, level, left, right, differences };
}

export function levelCount() {
  return LEVELS.length;
}
