// Everyone who lives by the tide table. Cocklers walk out on the sandbanks as the sea leaves them and
// hurry home ahead of the flood, so where they stand tells you if a road is safe. Sanderlings feed on
// the wet sand and burst up as you pass. Skiffs lie over at the ebb and lift again on the flood.
import { TIDE } from '../config.js';
import { clamp, createRandom, damp, dampAngle, smoothstep, wrapAngle } from '../engine/math.js';
import { besideWay, tidalStretches } from '../world/shore.js';
import { poseCockler, poseShorebird, poseSkiff } from './shore-models.js';

const FLOCK = 9;
const HOME_SIDE = 0.55;
const SEEN = { folk: 240, birds: 190, skiff: 520 };
const NAMES = ['Pim', 'Dorrit', 'Hale', 'Sorrel', 'Bracken', 'Lowen', 'Merrin', 'Tolly', 'Isk', 'Wenna', 'Corm', 'Perrin'];
const LINES = {
  ebb: ['She is going out. Follow the wet sand and you will stay ahead of her.', 'Good raking today. While you see us out here, the road is safe.', 'Mind the pools. They hold the sky, but they will not hold your cart.'],
  turn: ['The birds lift before the water comes. Watch them, not the sea.', 'When we shoulder our rakes, you turn round too.'],
  flood: ['Bank is under. Sail it, or sit with us and wait for the ebb.', 'There is a road under that water. Give her a few minutes.'],
};

export function createShoreLife(terrain) {
  const random = createRandom(7203);
  const folk = [], flocks = [], skiffs = [];
  const dry = (x, z, sea) => terrain.height(x, z) - sea;

  for (const { way, start, end } of tidalStretches(terrain)) {
    const run = end - start;
    for (let i = 0; i < 2; i += 1) {
      const fromStart = i === 0;
      const work = Math.round(fromStart ? start + run * (0.18 + random() * 0.18) : end - run * (0.18 + random() * 0.18));
      const side = (random() < 0.5 ? -1 : 1) * (5.5 + random() * 2.5);
      // Home is the first spot up the road that even the top of the flood leaves dry.
      let home = fromStart ? start - 3 : end + 3;
      while (home > 1 && home < way.points.length - 2 && terrain.height(...besideWay(way, home, side * HOME_SIDE)) < TIDE.high + 0.2) home += fromStart ? -1 : 1;
      home = clamp(home, 1, way.points.length - 2);
      // The lowest step between the two is the one the sea takes first, so that is the one they watch.
      let lowest = 99;
      for (let k = Math.min(home, work); k <= Math.max(home, work); k += 1) lowest = Math.min(lowest, terrain.height(...besideWay(way, k, side)));
      folk.push({
        way, home, work, lowest, at: home, side, x: 0, y: 0, z: 0, yaw: random() * 6, size: 1 + random() * 0.16,
        look: folk.length, name: NAMES[folk.length % NAMES.length], seed: random() * 6, stride: 0, pace: 0, work01: 0, wave: 0, gave: false, said: 0,
      });
    }
    for (const share of run > 40 ? [0.3, 0.7] : [0.5]) {
      const [x, z] = besideWay(way, start + run * share, (random() < 0.5 ? -1 : 1) * 4);
      flocks.push({
        x, z, up: false, air: 0,
        birds: Array.from({ length: FLOCK }, () => {
          const a = random() * 6.28, d = 1 + Math.sqrt(random()) * 7;
          return { restX: x + Math.sin(a) * d, restZ: z + Math.cos(a) * d, x: x + Math.sin(a) * d, y: 0, z: z + Math.cos(a) * d, vx: 0, vy: 0, vz: 0, yaw: random() * 6.28, bank: 0, flying: false, delay: 0, seed: random() };
        }),
      });
    }
    // A mooring needs ground that dries at the ebb but floats a hull at the flood.
    for (let tries = 0; tries < 30; tries += 1) {
      const [x, z] = besideWay(way, start + run * random(), (random() < 0.5 ? -1 : 1) * (11 + random() * 8));
      const y = terrain.height(x, z);
      if (y < -1.7 || y > 0.7 || terrain.roadDistance(x, z) < 9) continue;
      skiffs.push({ x, z, ground: y, y, yaw: random() * 6.28, afloat: 0, look: skiffs.length, seed: random() * 6 });
      break;
    }
  }

  function placeFolk(f, sea) {
    // They keep to the road on dry land and step aside from the wheels once they are on the sand.
    const out = clamp(Math.abs(f.at - f.home) / 5, HOME_SIDE, 1);
    [f.x, f.z] = besideWay(f.way, f.at, f.side * out);
    f.y = Math.max(terrain.height(f.x, f.z), sea - 0.95);
  }

  const safe = (f, tide) => f.lowest - tide.level > (tide.rising ? 0.45 : 0.05);

  function stepFolk(f, dt, tide, traveller) {
    const goal = safe(f, tide) ? f.work : f.home;
    const [px, pz] = [f.x, f.z];
    const homeward = goal === f.home, way = Math.sign(goal - f.at);
    let speed = 0;
    if (Math.abs(goal - f.at) > 0.05) {
      const [nx, nz] = besideWay(f.way, f.at + way, f.side);
      // Going out they wait for the water to clear; coming home they wade if they must.
      // The further from home, the harder they run.
      if (homeward || dry(nx, nz, tide.level) > -0.1) speed = homeward ? clamp(Math.abs(goal - f.at) * 0.35, 3.3, 7.5) : 1.8;
    }
    if (speed > 0) f.at += way * Math.min((speed * dt) / 4, Math.abs(goal - f.at));
    placeFolk(f, tide.level);
    const moved = Math.hypot(f.x - px, f.z - pz);
    f.stride += moved;
    f.pace = damp(f.pace, speed > 0 ? 1 : 0, 6, dt);
    const near = Math.hypot(traveller.x - f.x, traveller.z - f.z);
    const greeting = near < 20 && speed === 0;
    f.wave = damp(f.wave, greeting && near > 5 ? 1 : 0, 5, dt);
    f.work01 = damp(f.work01, speed === 0 && goal === f.work && !greeting ? 1 : 0, 4, dt);
    const face = greeting ? Math.atan2(traveller.x - f.x, traveller.z - f.z) : speed > 0 && moved > 1e-5 ? Math.atan2(f.x - px, f.z - pz) : null;
    if (face !== null) f.yaw = dampAngle(f.yaw, face, 6, dt);
  }

  function stepFlock(flock, dt, tide, traveller, time) {
    const near = Math.hypot(traveller.x - flock.x, traveller.z - flock.z);
    const wet = dry(flock.x, flock.z, tide.level) < 0.08;
    if (!flock.up && (near < 14 + Math.abs(traveller.speed) * 0.75 || wet)) {
      flock.up = true;
      flock.air = 0;
      const [ax, az] = [(flock.x - traveller.x) / (near || 1), (flock.z - traveller.z) / (near || 1)];
      for (const b of flock.birds) Object.assign(b, { delay: b.seed * 0.7, vx: ax * 5 + (b.seed - 0.5) * 6, vz: az * 5 + (((b.seed * 7) % 1) - 0.5) * 6, vy: 4.5 + b.seed * 3 });
    } else if (flock.up) {
      flock.air += dt;
      if (flock.air > 8 && near > 34 && !wet) flock.up = false;
    }
    flock.birds.forEach((b, i) => {
      const ground = terrain.height(b.restX, b.restZ);
      if (!b.flying && !flock.up) {
        b.y = Math.max(ground, tide.level - 0.1);
        return;
      }
      if (!b.flying) {
        b.delay -= dt;
        if (b.delay > 0) return;
        b.flying = true;
      }
      let tx = b.restX, ty = ground, tz = b.restZ;
      if (flock.up) {
        const a = time * 0.55 + (i / FLOCK) * 1.9 + flock.x, r = 17 + b.seed * 6;
        tx = flock.x + Math.sin(a) * r;
        tz = flock.z + Math.cos(a) * r;
        ty = Math.max(ground, tide.level) + 7 + b.seed * 4 + Math.sin(time * 1.3 + b.seed * 6) * 0.8;
      }
      const [dx, dy, dz] = [tx - b.x, ty - b.y, tz - b.z], far = Math.hypot(dx, dy, dz) || 1;
      const pace = Math.min(10, far * 1.4) / far;
      b.vx = damp(b.vx, dx * pace, 1.7, dt);
      b.vy = damp(b.vy, dy * pace, 1.9, dt);
      b.vz = damp(b.vz, dz * pace, 1.7, dt);
      b.x += b.vx * dt;
      b.y = Math.max(b.y + b.vy * dt, Math.max(terrain.height(b.x, b.z), tide.level) + 0.02);
      b.z += b.vz * dt;
      const heading = Math.atan2(b.vx, b.vz);
      if (Math.hypot(b.vx, b.vz) > 0.4) {
        b.bank = damp(b.bank, clamp(wrapAngle(b.yaw - heading) * 2, -0.8, 0.8), 4, dt);
        b.yaw = dampAngle(b.yaw, heading, 8, dt);
      }
      if (!flock.up && far < 0.35) Object.assign(b, { flying: false, x: b.restX, y: ground, z: b.restZ, bank: 0 });
    });
  }

  function stepSkiff(s, tide) {
    s.afloat = smoothstep(0.05, 0.7, tide.level - s.ground - 0.15);
    s.y = Math.max(s.ground + 0.05, tide.level - 0.42);
  }

  return {
    folk, flocks, skiffs,
    /** Put everyone where this tide would have them, for a fresh start or a staged scene. */
    settle(tide) {
      for (const f of folk) {
        f.at = safe(f, tide) ? f.work : f.home;
        f.work01 = f.at === f.work ? 1 : 0;
        placeFolk(f, tide.level);
      }
      for (const s of skiffs) stepSkiff(s, tide);
      for (const flock of flocks) for (const b of flock.birds) b.y = terrain.height(b.restX, b.restZ);
    },
    step(dt, tide, traveller, time) {
      for (const f of folk) stepFolk(f, dt, tide, traveller);
      for (const flock of flocks) stepFlock(flock, dt, tide, traveller, time);
      for (const s of skiffs) stepSkiff(s, tide);
    },
    collect(solids, eye, time) {
      const far = (p, reach) => Math.abs(p.x - eye[0]) > reach || Math.abs(p.z - eye[2]) > reach;
      for (const f of folk) if (!far(f, SEEN.folk)) poseCockler(solids, { ...f, work: f.work01 }, time);
      for (const flock of flocks) if (!far(flock, SEEN.birds)) for (const b of flock.birds) poseShorebird(solids, b, time);
      for (const s of skiffs) if (!far(s, SEEN.skiff)) poseSkiff(solids, s, time);
    },
    /** What E would do beside a cockler, or null. */
    offer(x, z) {
      const f = folk.find((p) => Math.hypot(p.x - x, p.z - z) < 4.2);
      return f ? { type: 'chat', folk: f, text: `Talk to ${f.name}` } : null;
    },
    /** A word about the tide and, the first time, a flask of oil if you have room for it. */
    chat(f, tide, quest) {
      const mood = tide.untilTurn() < 25 ? 'turn' : tide.level > 0 ? 'flood' : 'ebb';
      const line = LINES[mood][(f.said + f.look) % LINES[mood].length];
      f.said += 1;
      const gift = !f.gave && quest.oil < quest.oilCapacity();
      if (gift) {
        f.gave = true;
        quest.oil += 1;
      }
      return { name: `${f.name}, cockler`, line: gift ? `${line} Here, take a flask of oil.` : line, gift };
    },
  };
}
