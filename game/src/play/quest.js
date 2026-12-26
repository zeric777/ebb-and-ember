// The task: carry a burning ember from lit lamps to dark ones until all seven beacons shine, then
// close the ring at the Hearth. Holds the flame, the oil, the gifts, the tide glass and the save.
import { FLAME, REACH, SAVE_KEY, WORLD } from '../config.js';
import { createRandom } from '../engine/math.js';
import { BEACONS, ISLANDS, LANDMARK_SCALE, WRECKS } from '../world/atlas.js';
import { LANDMARK_MODELS } from '../world/landmarks.js';

const LAMP_GAP = 185;

function placeLamps(terrain) {
  const lamps = [];
  for (const way of terrain.ways) {
    const count = Math.max(1, Math.round((way.points.length * 4) / LAMP_GAP) - 1);
    for (let i = 1; i <= count; i += 1) {
      const k = Math.round((i / (count + 1)) * (way.points.length - 1));
      const [x, z] = way.points[k], [nx, nz] = way.points[Math.min(way.points.length - 1, k + 1)];
      const l = Math.hypot(nx - x, nz - z) || 1, side = i % 2 ? 1 : -1;
      const px = x - ((nz - z) / l) * 4.6 * side, pz = z + ((nx - x) / l) * 4.6 * side;
      if (BEACONS.some((b) => Math.hypot(b.x - px, b.z - pz) < 52)) continue;
      const y = terrain.height(px, pz), yaw = Math.atan2(-(z - pz), x - px);
      lamps.push({ x: px, y, z: pz, yaw, light: [px + Math.cos(yaw) * 1.35, y + 4.65, pz - Math.sin(yaw) * 1.35], lit: false, bornAt: -99 });
    }
  }
  return lamps;
}

function placeGlass(terrain) {
  const random = createRandom(808);
  const glass = WRECKS.map(([x, z]) => ({ x, z, y: terrain.height(x, z) + 1.1, wreck: true, taken: false }));
  for (const island of ISLANDS) {
    const wanted = island.r > 200 ? 4 : 1;
    for (let found = 0, tries = 0; found < wanted && tries < 400; tries += 1) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * island.r * 0.95;
      const x = island.x + Math.sin(a) * d, z = island.z + Math.cos(a) * d, y = terrain.height(x, z);
      if (y < 2.6 || terrain.normal(x, z)[1] < 0.87 || terrain.roadDistance(x, z) < 22) continue;
      if (glass.some((g) => Math.hypot(g.x - x, g.z - z) < 70) || BEACONS.some((b) => Math.hypot(b.x - x, b.z - z) < 60)) continue;
      glass.push({ x, z, y: y + 1.1, wreck: false, taken: false });
      found += 1;
    }
  }
  return glass;
}

export function createQuest(terrain) {
  const beacons = BEACONS.map((b) => {
    const at = (LANDMARK_MODELS[b.id]().lampAt ?? [0, b.lamp, 0]).map((v) => v * LANDMARK_SCALE);
    const fx = b.x + b.foot[0] * LANDMARK_SCALE, fz = b.z + b.foot[1] * LANDMARK_SCALE;
    return {
      ...b, light: [b.x + at[0], b.ground + at[1], b.z + at[2]], footAt: [fx, terrain.height(fx, fz), fz],
      keeperAt: [fx + 2.6, terrain.height(fx + 2.6, fz + 1.6), fz + 1.6], lit: b.id === 'hearth', bornAt: -99, met: false,
    };
  });
  const quest = {
    beacons, lamps: placeLamps(terrain), glass: placeGlass(terrain), gifts: new Set(),
    flame: FLAME.seconds, lit: true, oil: FLAME.oil, goal: 'mill', pins: [], explored: new Set(), closed: false, seconds: 0, distance: 0, events: [],
  };
  const say = (type, data = {}) => quest.events.push({ type, ...data });

  Object.assign(quest, {
    glassCount: () => quest.glass.filter((g) => g.taken).length,
    beaconCount: () => beacons.filter((b) => b.lit).length,
    /** How much of the archipelago has been found so far, each as [found, there to find]. */
    tally: () => ({
      shores: [quest.explored.size, ISLANDS.length],
      lamps: [quest.lamps.filter((l) => l.lit).length, quest.lamps.length],
      wrecks: [quest.glass.filter((g) => g.wreck && g.taken).length, WRECKS.length],
      glass: [quest.glassCount(), quest.glass.length],
    }),
    capacity: () => (FLAME.seconds + Math.floor(quest.glassCount() / 4) * FLAME.glassBonus) * (quest.gifts.has('oil') ? FLAME.oilBonus : 1),
    oilCapacity: () => FLAME.oil + Math.floor(quest.glassCount() / 12),
    beacon: (id) => beacons.find((b) => b.id === id),
    ready: () => beacons.every((b) => b.lit) && !quest.closed,

    /** Burn the ember down: faster when running or in spray, out at once in deep water. */
    burn(dt, traveller) {
      quest.seconds += dt;
      quest.distance += Math.abs(traveller.speed) * dt;
      if (!quest.lit || quest.closed) return;
      const rate = traveller.spray ? FLAME.spray : traveller.sprinting ? FLAME.sprint : 1;
      const before = quest.flame;
      quest.flame -= dt * rate;
      if (before > 20 && quest.flame <= 20) say('guttering');
      if (traveller.swimming || quest.flame <= 0) {
        quest.lit = false;
        quest.flame = 0;
        say('out', { drowned: traveller.swimming });
      }
    },

    /** What E would do from here, or null. */
    offer(x, z) {
      let best = null;
      const near = (px, pz, reach) => Math.hypot(px - x, pz - z) < reach;
      for (const b of beacons) {
        if (near(b.footAt[0], b.footAt[2], REACH.beacon)) {
          if (b.id === 'hearth' && quest.ready()) best = quest.lit ? { type: 'close', beacon: b, text: 'Close the ring of lights' } : { type: 'refill', at: b.footAt, text: 'Take the ember' };
          else if (!b.lit) best = quest.lit ? { type: 'light', beacon: b, text: `Light ${b.name}` } : { type: 'none', text: 'Your lantern is out. Bring an ember from any lit lamp' };
          else if (!b.met) best = { type: 'talk', beacon: b, text: `Talk to ${b.keeper}` };
          else if (!quest.lit || quest.flame < quest.capacity() - 4 || quest.oil < quest.oilCapacity()) best = { type: 'refill', at: b.footAt, oil: true, text: quest.lit ? 'Feed the ember and fill your oil' : 'Take the ember' };
        }
      }
      if (best) return best;
      for (const l of quest.lamps) {
        if (!near(l.x, l.z, REACH.lamp)) continue;
        if (l.lit) return quest.lit && quest.flame > quest.capacity() - 6 ? null : { type: 'refill', at: l.light, text: quest.lit ? 'Feed the ember' : 'Take the ember' };
        if (!quest.lit) return { type: 'none', text: 'A cold waylamp. It needs an ember' };
        return quest.oil > 0 ? { type: 'lamp', lamp: l, text: `Light the waylamp  (oil ${quest.oil})` } : { type: 'none', text: 'No oil left. Fill up at a lit beacon' };
      }
      return null;
    },

    act(offer, time) {
      if (offer.type === 'light') {
        const b = offer.beacon;
        b.lit = true;
        b.met = true;
        b.bornAt = time;
        if (b.gift) quest.gifts.add(b.gift);
        quest.fill(true);
        const dark = beacons.filter((o) => !o.lit).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z));
        quest.goal = dark.length > 0 ? dark[0].id : 'hearth';
        say('beacon', { beacon: b });
      } else if (offer.type === 'talk') {
        offer.beacon.met = true;
        say('talk', { beacon: offer.beacon });
      } else if (offer.type === 'refill') {
        quest.fill(Boolean(offer.oil));
        say('refill', { at: offer.at });
      } else if (offer.type === 'lamp') {
        offer.lamp.lit = true;
        offer.lamp.bornAt = time;
        quest.oil -= 1;
        quest.flame = Math.max(quest.flame - FLAME.lampCost, 6);
        say('lamp', { at: offer.lamp.light });
      } else if (offer.type === 'close') {
        quest.closed = true;
        say('closed');
      } else return;
      quest.save();
    },

    fill(oil) {
      quest.lit = true;
      quest.flame = quest.capacity();
      if (oil) quest.oil = quest.oilCapacity();
    },

    /** Pick up glass underfoot and note new shores. */
    notice(x, y, z) {
      for (const g of quest.glass) {
        if (g.taken || Math.hypot(g.x - x, g.y - y - 0.8, g.z - z) > REACH.glass) continue;
        g.taken = true;
        const count = quest.glassCount();
        say('glass', { at: [g.x, g.y, g.z], count, total: quest.glass.length, grew: count % 4 === 0 });
        quest.save();
      }
      if (terrain.height(x, z) < 2.4) return;
      const island = terrain.island(x, z);
      if (Math.hypot(island.x - x, island.z - z) < island.r * 1.1 && !quest.explored.has(island.id)) {
        quest.explored.add(island.id);
        say('shore', { name: island.name });
      }
    },

    save(where) {
      if (where) quest.where = where;
      if (quest.staged) return;
      const data = {
        beacons: beacons.filter((b) => b.lit).map((b) => b.id), met: beacons.filter((b) => b.met).map((b) => b.id), lamps: quest.lamps.map((l) => (l.lit ? 1 : 0)), glass: quest.glass.map((g) => (g.taken ? 1 : 0)),
        gifts: [...quest.gifts], flame: quest.flame, lit: quest.lit, oil: quest.oil, goal: quest.goal, explored: [...quest.explored], closed: quest.closed, seconds: quest.seconds, distance: quest.distance, where: quest.where,
      };
      try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      } catch {
        // Storage can be off (private windows): the journey then lasts this visit only.
      }
    },

    load() {
      try {
        const data = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null');
        if (!data || data.lamps.length !== quest.lamps.length || data.glass.length !== quest.glass.length) return null;
        for (const b of beacons) {
          b.lit = data.beacons.includes(b.id);
          b.met = data.met.includes(b.id);
        }
        quest.lamps.forEach((l, i) => { l.lit = data.lamps[i] === 1; });
        quest.glass.forEach((g, i) => { g.taken = data.glass[i] === 1; });
        quest.gifts = new Set(data.gifts);
        quest.explored = new Set(data.explored);
        for (const k of ['flame', 'lit', 'oil', 'goal', 'closed', 'seconds', 'distance', 'where']) quest[k] = data[k];
        return data;
      } catch {
        return null;
      }
    },
  });
  if (Math.abs(terrain.size - 1) !== WORLD.cells) throw new Error('terrain and world size disagree');
  return quest;
}

/** Posts and braziers as props, so they are drawn with everything else that stands still. */
export function questFixtures(quest, pose) {
  const fixture = (prop, x, y, z, yaw, size) => ({ prop, x, y, z, radius: 8, matrix: pose(x, y, z, yaw, 0, 0, size), tint: [1, 1, 1], sway: 0 });
  return [
    ...quest.lamps.map((l) => fixture('lampPost', l.x, l.y, l.z, l.yaw, 1.35)),
    ...quest.beacons.map((b) => fixture('brazier', ...b.footAt, 0, 1.3)),
  ];
}
