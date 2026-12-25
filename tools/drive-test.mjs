// Drives the cart along every way, both directions, with the real physics but no browser, so a whole
// journey takes a moment. Reports any road the Sandpiper cannot finish and where it stuck.
import { createQuest } from '../game/src/play/quest.js';
import { createSailCart } from '../game/src/play/sail-cart.js';
import { BEACONS, LANDMARK_SCALE } from '../game/src/world/atlas.js';
import { createWalls } from '../game/src/world/collision.js';
import { LANDMARK_WALLS } from '../game/src/world/landmarks.js';
import { scatterProps } from '../game/src/world/props.js';
import { createRouteFinder } from '../game/src/world/route.js';
import { scatterShore } from '../game/src/world/shore.js';
import { createTerrain } from '../game/src/world/terrain.js';
import { createTide } from '../game/src/world/tide.js';

const STEP = 1 / 60, LIMIT = 420;
const terrain = createTerrain(), quest = createQuest(terrain), props = scatterProps(terrain);
const walls = createWalls([
  ...props.walls, ...scatterShore(terrain).walls, ...quest.lamps.map((l) => [l.x, l.z, 0.7]), ...quest.beacons.map((b) => [b.footAt[0], b.footAt[2], 1.4]),
  ...BEACONS.flatMap((b) => LANDMARK_WALLS[b.id].map(([x, z, r]) => [b.x + x * LANDMARK_SCALE, b.z + z * LANDMARK_SCALE, r * LANDMARK_SCALE])),
]);
let failed = 0;

function drive(name, points, whole = false) {
  const tide = createTide(), world = { terrain, walls, tide, gifts: new Set(), time: 0 };
  // Start and finish at the pads' edges: landmarks stand in the middle.
  const clear = whole ? points : points.filter(([x, z]) => BEACONS.every((b) => Math.hypot(b.x - x, b.z - z) > 34));
  const [a, b] = clear;
  const cart = createSailCart({ x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) });
  cart.y = terrain.height(cart.x, cart.z);
  let k = 0, t = 0, best = 0, since = 0;
  for (; t < LIMIT && k < clear.length - 3; t += STEP) {
    world.time = t;
    tide.step(STEP, t);
    for (let i = k; i < Math.min(clear.length, k + 12); i += 1) if (Math.hypot(clear[i][0] - cart.x, clear[i][1] - cart.z) < Math.hypot(clear[k][0] - cart.x, clear[k][1] - cart.z)) k = i;
    const target = clear[Math.min(clear.length - 1, k + 3)];
    const want = Math.atan2(target[0] - cart.x, target[1] - cart.z), off = Math.atan2(Math.sin(want - cart.yaw), Math.cos(want - cart.yaw));
    cart.step(STEP, { throttle: Math.abs(off) > 0.7 && cart.speed > 7 ? 0 : 1, steer: off > 0.06 ? -1 : off < -0.06 ? 1 : 0 }, world);
    if (k > best) { best = k; since = t; }
    if (t - since > 25) break;
  }
  const done = k >= clear.length - 3;
  if (!done) failed += 1;
  console.log(done ? 'ok  ' : 'FAIL', name.padEnd(24), `${t.toFixed(0)} s`, done ? '' : `stuck at ${cart.x.toFixed(0)},${cart.z.toFixed(0)} speed ${cart.speed.toFixed(1)} height ${cart.y.toFixed(1)} near wall ${walls.resolve({ x: cart.x, z: cart.z }, 1.6)}`);
}

for (const way of terrain.ways) {
  drive(`${way.from} > ${way.to}`, way.points);
  drive(`${way.to} > ${way.from}`, [...way.points].reverse());
}
// And the courses the game itself lays, from each brazier to every other light.
const finder = createRouteFinder(terrain);
for (const from of quest.beacons) {
  for (const to of quest.beacons) {
    if (from !== to) drive(`course ${from.id} > ${to.id}`, finder.find(from.footAt[0] + 5, from.footAt[2] + 5, to.id, -2).points, true);
  }
}
process.exitCode = failed ? 1 : 0;
