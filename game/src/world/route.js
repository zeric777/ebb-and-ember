// Finds the way: a shortest path over the atlas's roads and sandbanks that knows the tide, so the
// route it lays changes as banks drown and surface.
import { BEACONS, LANDMARK_SCALE, placeOf } from './atlas.js';
import { LANDMARK_WALLS } from './landmarks.js';

/** Water this deep over a road closes it to wheels and boots. */
export const FORD = 0.4;
const DROWNED_COST = 2.6;
const ROUND = [30, 36, 42, 50];

/** Ways meet under the landmarks; lead the traveller round the walls instead of through them. */
function skirt(points, beacon, isGoal) {
  const inside = ([x, z], r) => Math.hypot(x - beacon.x, z - beacon.z) < r;
  const enter = points.findIndex((p) => inside(p, 50));
  if (enter < 0) return points;
  let leave = enter;
  while (leave + 1 < points.length && inside(points[leave + 1], 50)) leave += 1;
  const foot = [beacon.x + beacon.foot[0] * LANDMARK_SCALE, beacon.z + beacon.foot[1] * LANDMARK_SCALE];
  const bearing = ([x, z]) => Math.atan2(x - beacon.x, z - beacon.z);
  const last = isGoal ? foot : points[leave];
  const from = bearing(points[enter]), turn = bearing(last) - from;
  let best = null;
  for (const radius of ROUND) {
    for (const way of [Math.atan2(Math.sin(turn), Math.cos(turn)), Math.atan2(Math.sin(turn), Math.cos(turn)) - Math.sign(Math.sin(turn) || 1) * Math.PI * 2]) {
      const steps = Math.max(1, Math.ceil((Math.abs(way) * radius) / 4));
      const arc = Array.from({ length: steps + 1 }, (_, i) => [beacon.x + Math.sin(from + (way * i) / steps) * radius, beacon.z + Math.cos(from + (way * i) / steps) * radius]);
      const hits = arc.filter(([x, z]) => LANDMARK_WALLS[beacon.id].some(([wx, wz, r]) => Math.hypot(beacon.x + wx * LANDMARK_SCALE - x, beacon.z + wz * LANDMARK_SCALE - z) < r * LANDMARK_SCALE + 2.5)).length;
      const cost = hits * 100 + arc.length;
      if (!best || cost < best.cost) best = { cost, arc };
    }
  }
  return [...points.slice(0, enter + 1), ...best.arc, last, ...points.slice(leave + 1)];
}

export function createRouteFinder(terrain) {
  const edges = terrain.ways.map((way) => ({ way, wet: way.points.map(([x, z]) => terrain.height(x, z)) }));

  function costs(edge, sea) {
    const total = [0];
    for (let i = 1; i < edge.wet.length; i += 1) {
      const [a, b] = [edge.way.points[i - 1], edge.way.points[i]];
      total.push(total[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]) * (edge.wet[i] < sea - FORD ? DROWNED_COST : 1));
    }
    return total;
  }

  function nearestOnWays(x, z) {
    let best = { d: 1e9, edge: 0, index: 0 };
    edges.forEach((edge, e) => edge.way.points.forEach((p, i) => {
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < best.d) best = { d, edge: e, index: i };
    }));
    return best;
  }

  /** The points to follow from x, z to the place `goal`, its length, how much is under water, its lowest step. */
  function find(x, z, goal, sea) {
    const start = nearestOnWays(x, z);
    const priced = edges.map((edge) => costs(edge, sea));
    const first = edges[start.edge].way, price = priced[start.edge];
    const open = new Map([
      [first.from, { cost: price[start.index], path: [[start.edge, start.index, 0]] }],
      [first.to, { cost: price[price.length - 1] - price[start.index], path: [[start.edge, start.index, first.points.length - 1]] }],
    ]);
    const done = new Set();
    while (open.size > 0) {
      const [node, reached] = [...open].reduce((a, b) => (b[1].cost < a[1].cost ? b : a));
      open.delete(node);
      done.add(node);
      if (node === goal) return expand(reached.path, x, z, sea, goal);
      edges.forEach(({ way }, e) => {
        const forward = way.from === node;
        if (!forward && way.to !== node) return;
        const next = forward ? way.to : way.from;
        if (done.has(next)) return;
        const last = way.points.length - 1, cost = reached.cost + priced[e][last];
        if (!open.has(next) || open.get(next).cost > cost) open.set(next, { cost, path: [...reached.path, forward ? [e, 0, last] : [e, last, 0]] });
      });
    }
    return { points: [[x, z], placeOf(goal)], length: 0, wet: 0, lowest: 99 };
  }

  function expand(path, x, z, sea, goal) {
    let points = [[x, z]];
    let length = 0, wet = 0, lowest = 99;
    for (const [e, from, to] of path) {
      const step = from <= to ? 1 : -1;
      for (let i = from; i !== to + step; i += step) {
        const p = edges[e].way.points[i], q = points[points.length - 1];
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        length += d;
        if (edges[e].wet[i] < sea - FORD) wet += d;
        lowest = Math.min(lowest, edges[e].wet[i]);
        points.push(p);
      }
    }
    for (const b of BEACONS) points = skirt(points, b, b.id === goal);
    return { points, length, wet, lowest };
  }

  return { find };
}
