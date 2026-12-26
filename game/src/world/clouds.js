// Low clouds, faceted like everything under them. They drift downwind over the archipelago and come
// round again, so there is always something up there to judge height by, and to glide between.
import { createRandom, pose, smoothstep } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';

const FIELD = 4600;
const COUNT = 62;
const DRIFT = 5;
/** The solid shader reads this glow as "soft": light soaks through instead of stopping at the surface. */
const SOFT = -1;

/** A flat-bottomed heap: puffs strewn over an oval, the tallest standing near its middle. */
function heap(seed) {
  const mesh = buildMesh((m) => m.lit(SOFT, () => {
    const random = createRandom(seed);
    const puffs = 8 + (seed % 3);
    for (let i = 0; i < puffs; i += 1) {
      const a = i * 2.4 + random(), out = Math.sqrt(i / puffs), tall = 1 - out * 0.8 + (random() - 0.5) * 0.3;
      m.blob(Math.sin(a) * out * 36, 1 + tall * 6, Math.cos(a) * out * 24, 11 + tall * 8, 6 + tall * 9, 10 + tall * 8, '#ffffff', 0.2, random, 6, 9);
    }
  }));
  // Press the underside nearly flat, the way fair-weather cloud sits on one level of air.
  for (let i = 1; i < mesh.data.length; i += 10) if (mesh.data[i] < 0) mesh.data[i] *= 0.18;
  return mesh;
}

export function createClouds() {
  const random = createRandom(311);
  const models = [11, 23, 34, 47, 58].map(heap);
  const clouds = Array.from({ length: COUNT }, (_, i) => ({
    model: models[i % models.length], x: (random() - 0.5) * FIELD, z: (random() - 0.5) * FIELD, y: 245 + random() * 170, yaw: random() * 6.28, size: 1.5 + random() ** 1.6 * 3.6,
  }));
  let driftX = 0, driftZ = 0;
  const wrap = (v) => ((((v + FIELD / 2) % FIELD) + FIELD) % FIELD) - FIELD / 2;

  return {
    clouds,
    step(dt, tide) {
      driftX += tide.windX * DRIFT * dt;
      driftZ += tide.windZ * DRIFT * dt;
    },
    collect(solids) {
      for (const c of clouds) {
        const x = wrap(c.x + driftX), z = wrap(c.z + driftZ);
        // They thin away before the edge they come back over, so none is seen to jump.
        const size = c.size * smoothstep(FIELD / 2, FIELD / 2 - 420, Math.max(Math.abs(x), Math.abs(z)));
        if (size > 0.02) solids.push({ builder: c.model, matrix: pose(x, c.y, z, c.yaw, 0, 0, size, size * 0.82, size), radius: 62 * size, airy: true });
      }
    },
  };
}
