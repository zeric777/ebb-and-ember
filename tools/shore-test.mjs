// Runs two whole tides over the shore without a browser: do the cocklers work the ebb and get home dry,
// do the birds lift and settle, do the skiffs float and ground, does a talk give its one flask of oil,
// and does the sea close and open a road at the moment the task panel said it would?
import { createShoreLife } from '../game/src/play/shore-life.js';
import { createTerrain } from '../game/src/world/terrain.js';
import { createTide } from '../game/src/world/tide.js';

const STEP = 1 / 30;
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(ok ? 'ok  ' : 'FAIL', name, detail); };

const terrain = createTerrain(), life = createShoreLife(terrain), tide = createTide();
const away = { x: 1200, z: 1200, speed: 0 };
let time = 0;
tide.refresh(0);
life.settle(tide);
const run = (seconds, traveller = away, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) {
    time += STEP;
    tide.step(STEP, time);
    life.step(STEP, tide, traveller, time);
    each();
  }
};
const until = (phase) => ((phase - tide.phase + 1) % 1) * 300;
check('someone lives here', life.folk.length > 12 && life.flocks.length > 8 && life.skiffs.length > 6, `${life.folk.length} cocklers, ${life.flocks.length} flocks, ${life.skiffs.length} skiffs`);

let deepest = 0;
const wade = () => { for (const f of life.folk) deepest = Math.max(deepest, tide.level - terrain.height(f.x, f.z)); };
for (const round of [1, 2]) {
  run(until(0.75), away, wade);
  const out = life.folk.filter((f) => Math.abs(f.at - f.work) < 0.1).length;
  check(`ebb ${round}: cocklers out on the banks`, out > life.folk.length * 0.7, `${out} of ${life.folk.length}`);
  check(`ebb ${round}: skiffs aground`, life.skiffs.filter((s) => s.afloat < 0.5).length > life.skiffs.length * 0.6);
  run(until(0.25), away, wade);
  const wet = life.folk.filter((f) => terrain.height(f.x, f.z) < tide.level - 0.05).length;
  check(`flood ${round}: cocklers home and dry`, wet === 0 && life.folk.every((f) => Math.abs(f.at - f.home) < 0.1), `${wet} wet`);
  check(`flood ${round}: skiffs afloat`, life.skiffs.every((s) => s.afloat > 0.5));
}
check('nobody waded past the waist', deepest < 0.95, `${deepest.toFixed(2)} m`);

run(until(0.72));
const flock = life.flocks.find((f) => !f.up);
run(2.5, { x: flock.x + 3, z: flock.z, speed: 8 });
check('birds lift when passed', flock.birds.every((b) => b.flying));
run(30);
check('and settle again', flock.birds.every((b) => !b.flying));
check('nothing lost its numbers', [...life.folk, ...life.flocks.flatMap((f) => f.birds)].every((p) => [p.x, p.y, p.z, p.yaw].every(Number.isFinite)));

// The task panel promises how long a road stays open: it must shut, and open again, just when it says.
for (const brink of [-0.3, 0.9]) {
  for (const change of ['first', 'second']) {
    const over = tide.level > brink, promised = tide.untilPast(brink);
    run(promised - 1.5);
    const held = (tide.level > brink) === over;
    run(3);
    check(`water passes ${brink} m on time, ${change} way`, held && (tide.level > brink) !== over, `after ${promised} s`);
  }
}
check('a road above every tide never shuts', tide.untilPast(3) === Infinity);

const quest = { oil: 1, oilCapacity: () => 3 }, person = life.folk[0];
check('offers a talk', life.offer(person.x + 1, person.z)?.folk === person);
const first = life.chat(person, tide, quest), second = life.chat(person, tide, quest);
check('one flask each', first.gift && !second.gift && quest.oil === 2, first.line);
process.exitCode = failed ? 1 : 0;
