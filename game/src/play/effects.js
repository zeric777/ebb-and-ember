// Sparks, spray, dust and lamp-glow: a pool of short-lived motes plus the lights drawn fresh each frame.
import { createRandom } from '../engine/math.js';

const POOL = 1400;

export function createEffects() {
  const random = createRandom(99);
  const pool = Array.from({ length: POOL }, () => ({ life: 0 }));
  let cursor = 0;
  const spread = (k) => (random() - 0.5) * 2 * k;

  function spawn(options) {
    const p = pool[cursor];
    cursor = (cursor + 1) % POOL;
    Object.assign(p, { gravity: 0, drag: 0.6, grow: 0, solid: 0, alpha: 1 }, options);
    p.age = 0;
    return p;
  }

  return {
    random,
    burst(at, count, color, force = 5) {
      for (let i = 0; i < count; i += 1) {
        spawn({ x: at[0], y: at[1], z: at[2], vx: spread(force), vy: random() * force * 1.4, vz: spread(force), life: 0.7 + random() * 1.5, size: 0.25 + random() * 0.4, color, gravity: -3 });
      }
    },
    ember(at, strength = 1) {
      spawn({ x: at[0] + spread(0.08), y: at[1], z: at[2] + spread(0.08), vx: spread(0.3), vy: 0.7 + random() * 0.9, vz: spread(0.3), life: 0.6 + random() * 0.8, size: 0.09 * strength + random() * 0.07, color: [3, 1.3, 0.35], alpha: 0.9 });
    },
    spray(x, y, z, vx, vz, amount) {
      spawn({ x: x + spread(0.5), y: y + 0.1, z: z + spread(0.5), vx: vx + spread(1.6), vy: 1.2 + random() * 2.6 * amount, vz: vz + spread(1.6), life: 0.5 + random() * 0.6, size: 0.3 + random() * 0.5, grow: 0.8, color: [0.85, 0.92, 0.95], gravity: -8, solid: 1, alpha: 0.5 });
    },
    foam(x, y, z) {
      spawn({ x: x + spread(0.4), y: y + 0.3, z: z + spread(0.4), vx: spread(0.5), vy: 0.05, vz: spread(0.5), life: 1 + random() * 1.2, size: 0.3 + random() * 0.4, grow: 0.25, color: [0.8, 0.88, 0.92], solid: 1, alpha: 0.42 });
    },
    dust(x, y, z, color, amount = 1) {
      spawn({ x: x + spread(0.3), y: y + 0.1, z: z + spread(0.3), vx: spread(0.7), vy: 0.4 + random() * 0.8, vz: spread(0.7), life: 0.6 + random() * 0.7, size: 0.3 + random() * 0.4 * amount, grow: 1.1, color, solid: 1, alpha: 0.26 * amount });
    },
    step(dt) {
      for (const p of pool) {
        if (p.life <= 0) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.life = 0;
          continue;
        }
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vz *= k;
        p.vy = p.vy * k + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.size += p.grow * dt;
      }
    },
    /** Add every living mote to the frame, dimmed to the daylight when it is not its own light. */
    collect(out, ambient) {
      for (const p of pool) {
        if (p.life <= 0) continue;
        const t = p.age / p.life, a = p.alpha * (1 - t) * Math.min(1, p.age * 12);
        const k = p.solid ? ambient : 1;
        out.push([p.x, p.y, p.z, p.color[0] * k, p.color[1] * k, p.color[2] * k, a, p.size, p.solid]);
      }
    },
  };
}
