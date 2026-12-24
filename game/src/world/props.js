// The small things that repeat: trees, rocks, reeds, lamp posts, wrecks, crofts. Each is one mesh,
// scattered by the biome rules below and drawn as instances.
import { WORLD } from '../config.js';
import { createRandom, noise2, pose } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';
import { BEACONS, ISLANDS, JUNCTIONS, WRECKS } from './atlas.js';
import { cottage } from './landmarks.js';

const make = (seed, build) => buildMesh((m) => build(m, createRandom(seed)));

export const PROP_MODELS = {
  roundTree: make(1, (m, r) => {
    m.tube([[0, -1, 0], [0.2, 2.4, 0], [0.1, 4.4, 0.2]], (t) => 0.42 - t * 0.2, 6, '#6b4c36');
    m.blob(0, 6.2, 0, 2.9, 2.5, 2.9, '#5f9a48', 0.35, r);
    m.blob(1.4, 5, 0.9, 1.8, 1.5, 1.8, '#74ad52', 0.35, r, 4, 6);
    m.blob(-1.3, 5.3, -0.7, 1.9, 1.6, 1.9, '#528c44', 0.35, r, 4, 6);
  }),
  poplar: make(2, (m, r) => {
    m.column(0, -1, 0, 3, 0.34, 0.26, 6, '#6b4c36');
    m.blob(0, 6.6, 0, 1.5, 5, 1.5, '#8f9f3e', 0.3, r, 6, 7);
  }),
  autumnTree: make(3, (m, r) => {
    m.tube([[0, -1, 0], [-0.3, 3, 0.2], [0.2, 5.6, 0]], (t) => 0.46 - t * 0.22, 6, '#54392e');
    m.blob(0, 7.4, 0, 3.2, 2.6, 3.2, '#d8702f', 0.4, r);
    m.blob(1.7, 5.9, -0.8, 2, 1.6, 2, '#eaa23f', 0.4, r, 4, 6);
    m.blob(-1.5, 6.2, 1, 2.1, 1.7, 2.1, '#bf4b2d', 0.4, r, 4, 6);
  }),
  pine: make(4, (m) => {
    m.column(0, -1, 0, 3, 0.36, 0.3, 6, '#5d4436');
    m.lathe(0, 0, [[1.6, 0.3], [1.5, 2.5], [4.4, 0.7]], 8, '#3f6f5c');
    m.lathe(0, 0, [[3.8, 0.3], [3.7, 2], [6.6, 0.5]], 8, '#467a63', 0.2);
    m.lathe(0, 0, [[5.9, 0.2], [5.8, 1.5], [9.4, 0]], 8, '#508670', 0.3);
  }),
  candlebush: make(5, (m) => {
    [[0, 0, 4.4, 0.62], [1, 0.3, 2.7, 0.44], [-0.8, 0.5, 3.2, 0.46], [0.1, -0.9, 2, 0.4]].forEach(([x, z, h, w]) => {
      m.lathe(x, z, [[-0.6, w * 0.8], [h * 0.4, w], [h * 0.9, w * 0.8], [h, 0]], 7, '#6f9a6a');
      m.blob(x, h + 0.15, z, 0.3, 0.34, 0.3, '#ffcf6b', 0, Math.random, 3, 5);
    });
  }),
  palm: make(6, (m) => {
    m.tube([[0, -1, 0], [0.5, 2.8, 0], [1.5, 6, 0.2]], (t) => 0.4 - t * 0.16, 6, '#a4835c');
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), b = [1.5, 6, 0.2];
      const p = [0, 1.5, 2.8, 3.7].map((d, k) => [b[0] + s * d, b[1] + [0, 0.7, 0.2, -1.1][k], b[2] + c * d]);
      m.loft(p.map((q, k) => { const w = [0.12, 0.62, 0.5, 0.04][k]; return [[q[0] - c * w, q[1] - 0.12, q[2] + s * w], q, [q[0] + c * w, q[1] - 0.12, q[2] - s * w]]; }), i % 2 ? '#7fae5a' : '#96bd62');
    }
  }),
  reeds: make(7, (m, r) => {
    for (let i = 0; i < 11; i += 1) {
      const a = r() * 6.28, d = r() * 1.2, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 1.6 + r() * 1.5;
      m.triangle([x - 0.07, -0.6, z], [x + 0.07, -0.6, z], [x + (r() - 0.5) * 0.7, h, z + (r() - 0.5) * 0.7], '#8ea661');
      if (i % 3 === 0) m.box(x, h * 0.72, z, 0.16, 0.6, 0.16, '#7a4d33');
    }
  }),
  rock: make(8, (m, r) => {
    m.blob(0, 0.3, 0, 1.6, 1.2, 1.3, '#a8a296', 0.5, r, 4, 7);
    m.blob(1.3, 0, 0.6, 0.8, 0.6, 0.8, '#969084', 0.5, r, 3, 6);
  }),
  bush: make(9, (m, r) => {
    m.blob(0, 0.5, 0, 1.2, 0.9, 1.2, '#6c9a4c', 0.45, r, 4, 7);
    m.blob(0.9, 0.4, 0.4, 0.7, 0.6, 0.7, '#7fae58', 0.45, r, 4, 6);
  }),
  croft: make(10, (m) => cottage(m, 0, 0, 0, '#f1e6d0', '#a9583f')),
  wreck: make(11, (m) => {
    m.at(pose(0, 0.4, 0, 0, 0.06, 0.5), () => {
      for (let i = 0; i < 8; i += 1) {
        const z = -7 + i * 2, w = 2.9 * Math.sin(((i + 1.2) / 9.4) * Math.PI) ** 0.6;
        for (const side of [-1, 1]) m.tube([[0, -0.8, z], [side * w * 0.8, 0.1, z], [side * w, 2, z], [side * w * 0.92, 3.3, z]], (t) => 0.24 - t * 0.08, 5, '#6d5240');
        if (i < 5) m.box(-w * 0.93, 0.6 + (i % 2) * 0.7, z + 1, 0.16, 0.55, 2.1, '#8a6a4e');
      }
      m.box(0, -1, 0, 0.6, 0.6, 16, '#54392a');
      m.tube([[0, 0, 1], [1, 8, 0]], (t) => 0.32 - t * 0.12, 6, '#6d5240');
    });
  }),
  lampPost: make(12, (m) => {
    m.column(0, -5, 0, 5.4, 0.62, 0.42, 7, '#8d877b');
    m.box(0, 0.3, 0, 0.3, 4.5, 0.3, '#4c3a2f');
    m.box(0.5, 4.5, 0, 1.4, 0.2, 0.2, '#4c3a2f');
    m.box(1, 4.1, 0, 0.05, 0.4, 0.05, '#2e2a29');
    m.lathe(1, 0, [[4.1, 0.05], [3.9, 0.46], [3.86, 0.36]], 6, '#2f8f92');
    for (let i = 0; i < 4; i += 1) m.box(1 + [0.26, -0.26, 0.26, -0.26][i], 3.05, [0.26, 0.26, -0.26, -0.26][i], 0.06, 0.85, 0.06, '#2e2a29');
    m.column(1, 2.95, 0, 0.12, 0.42, 0.36, 6, '#2e2a29');
  }),
  brazier: make(13, (m) => {
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      m.tube([[Math.sin(a) * 0.95, -0.5, Math.cos(a) * 0.95], [Math.sin(a) * 0.32, 1, Math.cos(a) * 0.32], [Math.sin(a) * 0.72, 1.75, Math.cos(a) * 0.72]], () => 0.09, 5, '#33363d');
    }
    m.lathe(0, 0, [[1.1, 0.2], [1.3, 0.75], [1.85, 1], [1.7, 0.8], [1.6, 0]], 9, '#c08a43');
    m.column(0, -0.6, 0, 0.75, 1.7, 1.5, 9, '#8d877b');
  }),
};

/** What grows where: [prop, how many to try per island radius, spacing from the road, lowest ground]. */
const GROWTH = {
  meadow: [['roundTree', 2.2, 7, 4], ['bush', 0.7, 6, 3.6], ['rock', 0.25, 6, 1], ['croft', 0.12, 12, 4.4]],
  barley: [['poplar', 1.0, 7, 4], ['bush', 0.4, 6, 3.6], ['rock', 0.2, 6, 1], ['croft', 0.11, 12, 4.6]],
  dune: [['palm', 0.8, 7, 3], ['rock', 0.25, 6, 0.6], ['bush', 0.22, 6, 3]],
  autumn: [['autumnTree', 4.6, 7, 4], ['bush', 0.4, 6, 4], ['rock', 0.4, 6, 1], ['croft', 0.025, 12, 5]],
  marsh: [['reeds', 1.9, 5, 0.2], ['roundTree', 0.14, 7, 2.6], ['rock', 0.2, 6, 0]],
  mesa: [['candlebush', 1.0, 6, 4], ['rock', 0.9, 6, 1]],
  alpine: [['pine', 5.5, 7, 4], ['rock', 0.8, 6, 1]],
};
const WALLS = { roundTree: 0.6, poplar: 0.5, autumnTree: 0.65, pine: 0.6, palm: 0.5, candlebush: 0.9, rock: 1.3, croft: 4.4 };
const TREELINE = 78;

/** Scatter everything once: instances [prop, matrix, tint] and the circles that block the way. */
export function scatterProps(terrain) {
  const random = createRandom(20261224);
  const items = [];
  const walls = [];
  const clear = (x, z, distance) => BEACONS.every((b) => Math.hypot(b.x - x, b.z - z) > 58 + distance)
    && Object.values(JUNCTIONS).every(([jx, jz]) => Math.hypot(jx - x, jz - z) > 8 + distance);
  for (const island of ISLANDS) {
    for (const [prop, density, gap, lowest] of GROWTH[island.biome]) {
      const tries = Math.round(density * (island.r / 10) ** 2 * 0.42);
      for (let i = 0; i < tries; i += 1) {
        const a = random() * Math.PI * 2, d = Math.sqrt(random()) * island.r * 1.15;
        const x = island.x + Math.sin(a) * d, z = island.z + Math.cos(a) * d;
        const grove = noise2(x / 48, z / 48, 17);
        if ((prop.endsWith('Tree') || prop === 'pine') && grove < random() * 0.7 - 0.45) continue;
        if (Math.abs(x) > WORLD.size / 2 - 20 || Math.abs(z) > WORLD.size / 2 - 20) continue;
        if (terrain.roadDistance(x, z) < gap || !clear(x, z, prop === 'croft' ? 12 : 0)) continue;
        const y = terrain.height(x, z);
        const flat = terrain.normal(x, z)[1];
        if (y < lowest || (prop !== 'rock' && (flat < (prop === 'croft' ? 0.975 : 0.84) || y > TREELINE + grove * 14))) continue;
        const size = prop === 'croft' ? 1 : prop === 'rock' ? 0.6 + random() ** 3 * 3 : 0.75 + random() * 0.75;
        const shade = 0.86 + random() * 0.26;
        const warm = prop === 'rock' && island.biome === 'mesa' ? [1.15, 0.66, 0.5] : prop === 'pine' && y > 46 ? [1.5, 1.45, 1.6] : [1, 1, 1];
        items.push({ prop, x, y: y - 0.15, z, radius: 9 * size, matrix: pose(x, y - 0.15, z, random() * 6.28, 0, 0, size), tint: warm.map((v) => v * shade), sway: prop === 'rock' || prop === 'croft' ? 0 : prop === 'reeds' ? 0.05 : 0.012 });
        if (WALLS[prop]) walls.push([x, z, WALLS[prop] * size]);
      }
    }
  }
  for (const [x, z, yaw] of WRECKS) {
    const y = terrain.height(x, z);
    items.push({ prop: 'wreck', x, y, z, radius: 12, matrix: pose(x, y, z, yaw), tint: [1, 1, 1], sway: 0 });
  }
  return { items, walls };
}
