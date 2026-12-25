// What the sea leaves behind: shells, weed, driftwood, dark tide rocks and crab pots, strewn along the
// sandbanks and beaches between the ebb and the flood. Also finds the stretches of road the tide takes.
import { createRandom, pose } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';
import { BEACONS, ISLANDS } from './atlas.js';

const make = (seed, build) => buildMesh((m) => build(m, createRandom(seed)));
const TIDAL = 1.5;

function starfish(m, x, z, size, color, turn) {
  for (let i = 0; i < 5; i += 1) {
    const a = turn + (i / 5) * Math.PI * 2, b = a + 0.62, c = a - 0.62;
    const tip = [x + Math.sin(a) * size, 0.03, z + Math.cos(a) * size];
    const left = [x + Math.sin(c) * size * 0.36, 0.04, z + Math.cos(c) * size * 0.36];
    const right = [x + Math.sin(b) * size * 0.36, 0.04, z + Math.cos(b) * size * 0.36];
    m.triangle(left, right, [x, 0.13, z], color);
    m.triangle(left, tip, [x, 0.13, z], color);
    m.triangle(tip, right, [x, 0.13, z], color);
  }
}

/** A ribbed fan standing half out of the sand. */
function scallop(m, x, z, size, color, yaw) {
  m.at(pose(x, 0, z, yaw, -0.7, 0, size), () => {
    const rim = Array.from({ length: 8 }, (_, i) => {
      const a = -1.25 + (i / 7) * 2.5;
      return [Math.sin(a), Math.cos(a) * 0.95 + 0.1, i % 2 ? 0.12 : 0];
    });
    for (let i = 0; i < 7; i += 1) m.triangle([0, -0.05, 0.1], rim[i], rim[i + 1], i % 2 ? color : '#f6e6d2');
  });
}

export const SHORE_MODELS = {
  shells: make(31, (m, r) => {
    const colors = ['#f0c9ae', '#e9a48c', '#f4ead9', '#c9a3b4'];
    for (let i = 0; i < 9; i += 1) scallop(m, (r() - 0.5) * 3.4, (r() - 0.5) * 3.4, 0.13 + r() * 0.15, colors[i % 4], r() * 6.28);
    starfish(m, 0.4, -0.3, 0.42, '#e0703c', 0.4);
    starfish(m, -1.2, 0.9, 0.3, '#c94f55', 1.1);
    for (let i = 0; i < 7; i += 1) m.blob((r() - 0.5) * 3.8, 0.02, (r() - 0.5) * 3.8, 0.08 + r() * 0.12, 0.06, 0.08 + r() * 0.1, '#8f8a80', 0.3, r, 3, 5);
  }),
  seaweed: make(32, (m, r) => {
    for (let i = 0; i < 13; i += 1) {
      let x = (r() - 0.5) * 2.6, z = (r() - 0.5) * 1.1, a = r() * 6.28;
      const rows = Array.from({ length: 5 }, (_, k) => {
        const w = 0.09 * (1 - k * 0.17), row = [[x - Math.cos(a) * w, 0.05, z + Math.sin(a) * w], [x, 0.13 + r() * 0.1, z], [x + Math.cos(a) * w, 0.05, z - Math.sin(a) * w]];
        a += (r() - 0.5) * 1.3;
        x += Math.sin(a) * 0.36;
        z += Math.cos(a) * 0.36;
        return row;
      });
      m.loft(rows, ['#6b6a3c', '#7d6338', '#4f5534'][i % 3]);
    }
  }),
  driftwood: make(33, (m) => {
    m.tube([[-2, 0.12, 0], [-0.7, 0.26, 0.25], [0.8, 0.2, 0.05], [2.1, 0.42, -0.35]], (t) => 0.23 - t * 0.12, 6, '#b8aa96');
    m.tube([[-0.5, 0.25, 0.2], [-0.1, 0.75, 0.75], [0.1, 1.15, 0.9]], (t) => 0.11 - t * 0.07, 5, '#a5967f');
    m.tube([[0.9, 0.2, 0], [1.3, 0.7, -0.5], [1.9, 0.95, -0.7]], (t) => 0.09 - t * 0.06, 5, '#c5b9a6');
    m.tube([[-1.9, 0.14, 0.1], [-2.4, 0.5, 0.4]], (t) => 0.13 - t * 0.09, 5, '#a5967f');
  }),
  tideRock: make(34, (m, r) => {
    const stone = (x, z, w, h) => {
      m.blob(x, h * 0.25, z, w, h, w * 0.85, '#7c7a78', 0.45, r, 5, 8);
      m.blob(x, h * 0.02, z, w * 1.08, h * 0.55, w * 0.93, '#3f4a3c', 0.4, r, 4, 9);
      for (let i = 0; i < 9; i += 1) {
        const a = r() * 6.28;
        m.blob(x + Math.sin(a) * w * 0.93, h * (0.28 + r() * 0.4), z + Math.cos(a) * w * 0.8, 0.09, 0.09, 0.09, '#e6dfd0', 0, r, 2, 5);
      }
    };
    stone(0, 0, 1.25, 1.35);
    stone(1.7, 0.7, 0.75, 0.75);
    stone(-1.1, 1.2, 0.5, 0.45);
  }),
  crabPots: make(35, (m) => {
    const pot = (x, y, z, yaw) => m.at(pose(x, y, z, yaw), () => {
      m.box(0, 0, 0, 1.1, 0.1, 0.75, '#6d5240');
      for (let i = 0; i < 4; i += 1) {
        const px = -0.5 + i * 0.333;
        m.tube([[px, 0.05, -0.34], [px, 0.45, -0.3], [px, 0.62, 0], [px, 0.45, 0.3], [px, 0.05, 0.34]], () => 0.035, 4, '#a4835c');
      }
      for (const [y1, z1] of [[0.3, 0.33], [0.3, -0.33], [0.62, 0]]) m.box(0, y1, z1, 1.08, 0.04, 0.04, '#8a6a4e');
    });
    pot(0, 0, 0, 0.2);
    pot(1.25, 0, 0.25, -0.3);
    pot(0.55, 0.64, 0.1, 0.05);
    m.blob(-1, 0.2, 0.5, 0.24, 0.24, 0.24, '#d9553c', 0, Math.random, 5, 8);
    m.blob(-1.35, 0.17, 0.1, 0.2, 0.2, 0.2, '#f3e6c8', 0, Math.random, 5, 8);
  }),
};
export const SHORE_SMALL = ['shells', 'seaweed', 'driftwood', 'crabPots', 'tideRock'];

/** The runs of each road that lie low enough for the flood to cover, as index ranges into its points. */
export function tidalStretches(terrain) {
  const out = [];
  for (const way of terrain.ways) {
    let start = -1;
    way.points.forEach(([x, z], i) => {
      const low = terrain.height(x, z) < TIDAL && i < way.points.length - 1;
      if (low && start < 0) start = i;
      if (!low && start >= 0) {
        if (i - start >= 8) out.push({ way, start, end: i - 1 });
        start = -1;
      }
    });
  }
  return out;
}

/** The point `side` metres to the left of step k of a road. */
export function besideWay(way, k, side) {
  const i = Math.max(0, Math.min(way.points.length - 2, Math.floor(k))), t = Math.max(0, Math.min(1, k - i));
  const [a, b] = [way.points[i], way.points[i + 1]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * side, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * side];
}

/** Strew the shore: instances like the other props, and the rocks that block the way. */
export function scatterShore(terrain) {
  const random = createRandom(4417);
  const items = [], walls = [];
  const place = (prop, x, z, size) => {
    const y = terrain.height(x, z);
    const shade = 0.88 + random() * 0.24;
    items.push({ prop, x, y, z, radius: 3 * size, matrix: pose(x, y - 0.02, z, random() * 6.28, 0, 0, size), tint: [shade, shade, shade], sway: 0 });
    if (prop === 'tideRock') walls.push([x, z, 1.3 * size]);
  };
  const pick = () => {
    const roll = random();
    return roll < 0.46 ? 'shells' : roll < 0.64 ? 'seaweed' : roll < 0.76 ? 'driftwood' : roll < 0.96 ? 'tideRock' : 'crabPots';
  };
  const sizeOf = (prop) => (prop === 'tideRock' ? 0.45 + random() ** 2 * 1.3 : prop === 'crabPots' ? 1 : prop === 'seaweed' ? 0.4 + random() * 0.35 : 0.8 + random() * 0.6);
  for (const { way, start, end } of tidalStretches(terrain)) {
    for (let k = start; k <= end; k += 1) {
      for (let n = 0; n < 2; n += 1) {
        const prop = pick(), firm = prop === 'tideRock' || prop === 'crabPots' || prop === 'driftwood';
        const [x, z] = besideWay(way, k + random(), (random() < 0.5 ? -1 : 1) * ((firm ? 8 : 3) + random() * 12));
        const y = terrain.height(x, z);
        if (y < -2.6 || y > 2.4 || (firm && terrain.roadDistance(x, z) < 7)) continue;
        place(prop, x, z, sizeOf(prop));
      }
    }
  }
  for (const island of ISLANDS) {
    for (let i = 0; i < island.r * 2.2; i += 1) {
      const a = random() * 6.28, d = island.r * (0.75 + random() * 0.45), x = island.x + Math.sin(a) * d, z = island.z + Math.cos(a) * d;
      const y = terrain.height(x, z);
      if (y < -1.2 || y > 2.3 || terrain.roadDistance(x, z) < 8 || BEACONS.some((b) => Math.hypot(b.x - x, b.z - z) < 60)) continue;
      const prop = pick();
      place(prop, x, z, sizeOf(prop));
    }
  }
  return { items, walls };
}
