// Prints facts about the generated world that a player would trip over: road grades, bank heights, pads.
import { createTerrain } from '../game/src/world/terrain.js';
import { BEACONS, ISLANDS } from '../game/src/world/atlas.js';

const t0 = performance.now();
const terrain = createTerrain();
console.log('built in', Math.round(performance.now() - t0), 'ms');
for (const b of BEACONS) console.log(b.id.padEnd(8), 'ground', b.ground.toFixed(1), 'here', terrain.height(b.x, b.z).toFixed(1));
for (const w of terrain.ways) {
  let steep = 0, sea = 0, low = 99;
  for (let i = 1; i < w.points.length; i += 1) {
    const [a, b] = [w.points[i - 1], w.points[i]];
    const ha = terrain.height(...a), hb = terrain.height(...b);
    const g = Math.abs(hb - ha) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
    if (g > 0.5) console.log('   steep', w.from, w.to, i, b.map(Math.round), ha.toFixed(1), hb.toFixed(1));
    steep = Math.max(steep, g);
    low = Math.min(low, hb);
    if (hb < 1.7) sea += 4;
  }
  console.log(`${w.from}-${w.to}`.padEnd(16), 'length', w.points.length * 4, 'grade', steep.toFixed(2), 'lowest', low.toFixed(2), 'floods', sea);
}
let peak = -99;
for (const h of terrain.heights) peak = Math.max(peak, h);
console.log('peak', peak.toFixed(1), 'islands', ISLANDS.length);
