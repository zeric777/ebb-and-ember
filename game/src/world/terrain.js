// Raises the archipelago from the atlas: island shapes, roads and sandbanks cut into them, level pads
// for the landmarks, and the one colour picture that tints the ground, the grass and the player's chart.
import { WORLD } from '../config.js';
import { clamp, fractal, lerp, mix3, noise2, smoothstep } from '../engine/math.js';
import { rgb } from '../engine/mesh-builder.js';
import { BEACONS, ISLANDS, JUNCTIONS, placeOf, WAYS } from './atlas.js';

const N = WORLD.cells + 1;
const HALF = WORLD.size / 2;
const PAD = { inner: 36, outer: 66 };
export const COLOR_SIZE = 1024;

const TINT = {
  sand: rgb('#e8d3a0'), damp: rgb('#b99f74'), seabed: rgb('#7f9a83'), deep: rgb('#2f5a66'), road: rgb('#d8bb86'),
  meadow: [rgb('#7fae4e'), rgb('#5d9445'), rgb('#8d8a7c')],
  barley: [rgb('#e0bd55'), rgb('#b9ab4c'), rgb('#a08e6c')],
  dune: [rgb('#f0dfb4'), rgb('#e2cb98'), rgb('#c8b58d')],
  autumn: [rgb('#b08a3e'), rgb('#8f7436'), rgb('#7d6d5c')],
  marsh: [rgb('#6f8f5c'), rgb('#4f7a5e'), rgb('#6f7a6c')],
  mesa: [rgb('#d4784a'), rgb('#c2623c'), rgb('#a44a33')],
  alpine: [rgb('#7d9a78'), rgb('#66836e'), rgb('#6d7484')],
  snow: rgb('#f1f5fb'),
};

const shapes = {
  meadow: (x, z, core) => 4.5 + core * (9 + fractal(x / 95, z / 95, 3, 11) * 13),
  barley: (x, z, core) => 4.5 + core * (11 + fractal(x / 130, z / 130, 2, 21) * 13 + Math.sin(x / 46 + noise2(z / 70, x / 90, 3) * 2) * 1.6),
  dune: (x, z, core) => 3.6 + core * (4 + (1 - Math.abs(Math.sin((x * 0.8 + z * 0.5) / 34 + noise2(x / 80, z / 80, 31) * 1.9))) * 11),
  autumn: (x, z, core) => 4.5 + core * (13 + fractal(x / 85, z / 85, 4, 41) * 21),
  marsh: (x, z, core) => 1.7 + core * (0.7 + fractal(x / 38, z / 38, 3, 51) * 3.4),
  mesa: (x, z, core) => {
    const n = fractal(x / 105, z / 105, 3, 61) * 0.9 + core * 0.85;
    const step = (at, height) => smoothstep(at, at + 0.07, n) * height;
    return 4 + step(0.32, 15) + step(0.62, 19) + step(0.9, 20) + fractal(x / 30, z / 30, 2, 65) * 1.8;
  },
  alpine: (x, z, core, d, small) => 4 + Math.max(0, 1 - d) ** 1.45 * (small ? 24 : 188) + core * (1 - Math.abs(fractal(x / 95, z / 95, 4, 71))) * 30 * smoothstep(0.12, 0.45, d),
};

function islandHeight(island, x, z) {
  const reach = island.r * 1.5;
  if (Math.abs(x - island.x) > reach || Math.abs(z - island.z) > reach) return WORLD.floor;
  const wx = x + noise2(x / 120, z / 120, 5) * island.r * 0.16 + noise2(x / 42, z / 42, 6) * 9;
  const wz = z + noise2(x / 120, z / 120, 7) * island.r * 0.16 + noise2(x / 42, z / 42, 8) * 9;
  const d = Math.hypot(wx - island.x, wz - island.z) / island.r;
  if (d > 1.35) return WORLD.floor;
  const shore = 1 - smoothstep(0.78, 1.3, d);
  const core = 1 - smoothstep(0.25, 0.9, d);
  const scale = island.r < 120 ? 0.55 : 1;
  return lerp(WORLD.floor, shapes[island.biome](x, z, core * scale, d, scale < 1), shore);
}

/** Catmull-Rom through a way's points, sampled about every `gap` metres. */
export function sampleWay(way, gap = 4) {
  const points = [placeOf(way.from), ...way.via, placeOf(way.to)];
  const out = [];
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const steps = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap));
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function createTerrain() {
  const heights = new Float32Array(N * N).fill(WORLD.floor);
  const wayDistance = new Float32Array(N * N).fill(99);
  const islandAt = new Uint8Array(N * N);
  const at = (i) => i * WORLD.cell - HALF;

  for (let iz = 0; iz < N; iz += 1) {
    for (let ix = 0; ix < N; ix += 1) {
      const x = at(ix), z = at(iz);
      let best = WORLD.floor + fractal(x / 160, z / 160, 3, 91) * 4, nearest = 1e9;
      for (let k = 0; k < ISLANDS.length; k += 1) {
        const island = ISLANDS[k];
        const reach = Math.hypot(x - island.x, z - island.z) / island.r;
        if (reach < nearest) {
          nearest = reach;
          islandAt[iz * N + ix] = k;
        }
        best = Math.max(best, islandHeight(island, x, z));
      }
      heights[iz * N + ix] = best;
    }
  }

  function height(x, z) {
    const gx = clamp((x + HALF) / WORLD.cell, 0, WORLD.cells - 0.001), gz = clamp((z + HALF) / WORLD.cell, 0, WORLD.cells - 0.001);
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const i = iz * N + ix;
    const a = heights[i], b = heights[i + 1], c = heights[i + N], d = heights[i + N + 1];
    // The same diagonal the mesh is cut on, so feet stand on the triangle that is drawn.
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  function eachCellNear(x, z, radius, visit) {
    const x0 = Math.max(0, Math.ceil((x - radius + HALF) / WORLD.cell)), x1 = Math.min(N - 1, Math.floor((x + radius + HALF) / WORLD.cell));
    const z0 = Math.max(0, Math.ceil((z - radius + HALF) / WORLD.cell)), z1 = Math.min(N - 1, Math.floor((z + radius + HALF) / WORLD.cell));
    for (let iz = z0; iz <= z1; iz += 1) {
      for (let ix = x0; ix <= x1; ix += 1) {
        const d = Math.hypot(at(ix) - x, at(iz) - z);
        if (d <= radius) visit(iz * N + ix, d);
      }
    }
  }

  function levelPads(outer) {
    for (const b of BEACONS) {
      eachCellNear(b.x, b.z, outer, (i, d) => {
        heights[i] = lerp(b.ground, heights[i], smoothstep(PAD.inner, outer, d));
      });
    }
    for (const [x, z, ground] of crossings) {
      eachCellNear(x, z, 30, (i, d) => {
        heights[i] = lerp(ground, heights[i], smoothstep(9, 30, d));
      });
    }
  }

  for (const b of BEACONS) b.ground = b.pad ?? Math.max(3.4, height(b.x, b.z));
  const crossings = Object.values(JUNCTIONS).map(([x, z]) => [x, z, clamp(height(x, z), 4, 9)]);
  levelPads(PAD.outer);

  // Every way gets a height profile: the ground smoothed along it, never under its sandbank, and
  // never steeper than a loaded cart can climb.
  const ways = WAYS.map((way) => {
    const points = sampleWay(way);
    let level = points.map(([x, z]) => Math.max(height(x, z), way.bar));
    const first = level[0], last = level[level.length - 1];
    for (let pass = 0; pass < 10; pass += 1) {
      level = level.map((v, i) => (level[Math.max(0, i - 2)] + level[Math.max(0, i - 1)] + v + level[Math.min(level.length - 1, i + 1)] + level[Math.min(level.length - 1, i + 2)]) / 5);
      level[0] = first;
      level[level.length - 1] = last;
    }
    // On a pad the road is the pad; its climb starts at the edge.
    const held = points.map(([x, z]) => BEACONS.find((b) => Math.hypot(b.x - x, b.z - z) < PAD.inner + 4));
    level = level.map((v, i) => held[i]?.ground ?? v);
    const rise = (i) => 0.22 * Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    for (let i = 1; i < level.length - 1; i += 1) if (!held[i]) level[i] = clamp(level[i], level[i - 1] - rise(i), level[i - 1] + rise(i));
    for (let i = level.length - 2; i > 0; i -= 1) if (!held[i]) level[i] = clamp(level[i], level[i + 1] - rise(i + 1), level[i + 1] + rise(i + 1));
    return { ...way, points, level };
  });

  const profile = new Float32Array(N * N);
  for (const way of ways) {
    way.points.forEach(([x, z], k) => {
      eachCellNear(x, z, 48, (i, d) => {
        if (d < wayDistance[i]) {
          wayDistance[i] = d;
          profile[i] = way.level[k];
        }
      });
    });
  }
  for (let i = 0; i < heights.length; i += 1) {
    const d = wayDistance[i];
    if (d > 48) continue;
    const natural = heights[i];
    let h = lerp(profile[i], natural, smoothstep(5, 15, d));
    // Sandbanks shelve gently into the sea on either side.
    if (profile[i] < 3) h = Math.max(h, Math.min(profile[i], 1.2) - 0.1 - Math.max(0, d - 9) * 0.2 - Math.max(0, d - 22) * 0.3);
    heights[i] = h;
  }
  easeHighBanks();
  levelPads(PAD.inner + 5);

  /** The cuts above and below a mountain road are steep for this grid and would stand up as teeth. */
  function easeHighBanks() {
    for (let pass = 0; pass < 4; pass += 1) {
      const was = heights.slice();
      for (let i = N; i < heights.length - N; i += 1) {
        const d = wayDistance[i];
        if (d < 6.5 || d > 36 || was[i] < 24) continue;
        const beside = was[i - 1] + was[i + 1] + was[i - N] + was[i + N], corners = was[i - N - 1] + was[i - N + 1] + was[i + N - 1] + was[i + N + 1];
        heights[i] = was[i] * 0.25 + beside * 0.125 + corners * 0.0625;
      }
    }
  }

  function normal(x, z) {
    const e = 3;
    const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e);
    const l = Math.hypot(nx, 2 * e, nz);
    return [nx / l, (2 * e) / l, nz / l];
  }

  function cellIndex(x, z) {
    return clamp(Math.round((z + HALF) / WORLD.cell), 0, N - 1) * N + clamp(Math.round((x + HALF) / WORLD.cell), 0, N - 1);
  }
  const island = (x, z) => ISLANDS[islandAt[cellIndex(x, z)]];
  const roadDistance = (x, z) => wayDistance[cellIndex(x, z)];

  function smoothRoad(x, z) {
    const gx = clamp((x + HALF) / WORLD.cell, 0, WORLD.cells - 0.001), gz = clamp((z + HALF) / WORLD.cell, 0, WORLD.cells - 0.001);
    const ix = Math.floor(gx), iz = Math.floor(gz), i = iz * N + ix;
    return lerp(lerp(wayDistance[i], wayDistance[i + 1], gx - ix), lerp(wayDistance[i + N], wayDistance[i + N + 1], gx - ix), gz - iz);
  }

  /** The ground's colour picture: rgb the tint, alpha how much grass stands there. */
  function paintColors() {
    const pixels = new Uint8Array(COLOR_SIZE * COLOR_SIZE * 4);
    const texel = WORLD.size / COLOR_SIZE;
    for (let pz = 0; pz < COLOR_SIZE; pz += 1) {
      for (let px = 0; px < COLOR_SIZE; px += 1) {
        const x = (px + 0.5) * texel - HALF, z = (pz + 0.5) * texel - HALF;
        const h = height(x, z);
        const o = (pz * COLOR_SIZE + px) * 4;
        let c, grass = 0;
        if (h < -5.5) {
          c = mix3(TINT.seabed, TINT.deep, smoothstep(-5, -13, h));
        } else {
          const slope = 1 - normal(x, z)[1];
          const biome = island(x, z).biome;
          const [fresh, dark, rock] = TINT[biome];
          const patch = noise2(x / 23, z / 23, 81) * 0.5 + noise2(x / 7, z / 7, 82) * 0.3;
          c = mix3(fresh, dark, clamp(0.5 + patch, 0, 1));
          let bare = smoothstep(0.1, 0.24, slope + patch * 0.04);
          if (biome === 'dune') bare *= 0.4;
          if (biome === 'mesa') {
            const band = Math.sin(h * 0.95 + noise2(x / 60, z / 60, 83)) * 0.5 + 0.5;
            c = mix3(c, mix3(rock, rgb('#e79a63'), band), smoothstep(0.05, 0.2, slope));
          } else c = mix3(c, rock, bare);
          if (biome === 'alpine') c = mix3(c, TINT.snow, smoothstep(46, 74, h + patch * 16) * (1 - smoothstep(0.34, 0.52, slope) * smoothstep(12, 30, smoothRoad(x, z))));
          const beach = 1 - smoothstep(2.2, 3.7, h + patch * 0.8);
          if (biome !== 'marsh') c = mix3(c, TINT.sand, beach);
          c = mix3(c, TINT.damp, 1 - smoothstep(0.2, 1.8, h));
          c = mix3(c, TINT.seabed, 1 - smoothstep(-5, -1.2, h));
          grass = biome === 'dune' ? 0.12 : biome === 'mesa' ? 0.1 : 1;
          grass *= smoothstep(2.1, 3.6, h) * (1 - bare) * (1 - smoothstep(44, 60, h));
          const road = 1 - smoothstep(2.4, 4.4, smoothRoad(x, z) + patch);
          const dry = smoothstep(-1.6, -0.4, h);
          c = mix3(c, h > 2 ? TINT.road : TINT.sand, road * 0.86 * dry);
          grass *= 1 - (1 - smoothstep(3, 6.5, smoothRoad(x, z)));
        }
        for (let k = 0; k < 3; k += 1) pixels[o + k] = clamp(c[k] * 255, 0, 255);
        pixels[o + 3] = grass * 255;
      }
    }
    return pixels;
  }

  return { heights, size: N, height, normal, island, roadDistance, ways, colors: paintColors() };
}
