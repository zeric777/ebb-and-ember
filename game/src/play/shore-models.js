// The figures of the tide line: cocklers with their rakes, sanderlings in flocks, and the skiffs that
// lie over on the sand at the ebb and swing upright on the flood.
import { multiply, pose } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';
import { arm, coatedFigure, leg } from './models.js';

const WOOD = '#7b573c';

const FOLK = [
  ['#4f7f8c', '#e6c27a', '#d9553c'], ['#b9503c', '#f0dfb4', '#33586a'], ['#6d7a3f', '#c98f4a', '#f0d9a6'], ['#8a5a7c', '#e9d9b0', '#e8a53a'], ['#d08a3c', '#4a5f6b', '#f3e6c8'],
].map((look) => ({ body: coatedFigure(...look, false), arm: arm(look[0]) }));

const rake = buildMesh((m) => {
  m.box(0, -1.25, 0, 0.05, 2.2, 0.05, WOOD);
  m.box(0, -1.32, 0, 0.62, 0.07, 0.07, '#4a4038');
  for (let i = 0; i < 6; i += 1) m.box(-0.27 + i * 0.108, -1.5, 0.02, 0.03, 0.2, 0.03, '#4a4038');
});
const basket = buildMesh((m) => {
  m.lathe(0, 0, [[0, 0], [0, 0.24], [0.36, 0.34, '#c49a68'], [0.4, 0.3], [0.3, 0.27], [0.3, 0]], 9, '#a97a50');
  for (let i = 0; i < 6; i += 1) m.blob(Math.sin(i) * 0.16, 0.34, Math.cos(i * 1.7) * 0.16, 0.08, 0.05, 0.08, i % 2 ? '#f0c9ae' : '#d9d2c4', 0, Math.random, 3, 5);
  m.tube([[-0.31, 0.38, 0], [-0.2, 0.68, 0], [0.2, 0.68, 0], [0.31, 0.38, 0]], () => 0.022, 4, WOOD);
});

const birdBody = buildMesh((m) => {
  m.blob(0, 0, 0, 0.15, 0.14, 0.32, '#fbfaf4', 0, Math.random, 5, 7);
  m.blob(0, 0.05, -0.05, 0.145, 0.12, 0.3, '#a9947c', 0, Math.random, 5, 7);
  m.blob(0, 0.16, 0.27, 0.095, 0.095, 0.11, '#fbfaf4', 0, Math.random, 4, 6);
  m.box(0, 0.13, 0.46, 0.035, 0.035, 0.22, '#33302e', 0.6);
});
const birdLegs = buildMesh((m) => {
  for (const s of [-1, 1]) m.box(s * 0.05, -0.36, 0, 0.022, 0.28, 0.022, '#3a3330');
});
const birdWing = buildMesh((m) => m.loft([[[0, 0, 0.15], [0, 0, -0.15]], [[0.38, 0.05, 0.14], [0.38, 0.05, -0.13]], [[0.86, 0, 0.02], [0.86, 0, -0.1]]], (r) => (r === 0 ? '#fbfaf4' : '#6f6256')));

const skiffHulls = ['#d9553c', '#2f8f92', '#e8a53a'].map((paint) => buildMesh((m) => {
  const rows = Array.from({ length: 8 }, (_, i) => {
    const t = i / 7, z = -2.2 + t * 4.6, w = 0.92 * Math.sin(Math.min(1, 0.45 + t * 0.8) * Math.PI * 0.5) * (t > 0.5 ? 1 - ((t - 0.5) / 0.5) ** 2 * 0.96 : 1), top = 0.72 + (t - 0.3) ** 2 * 0.9, keel = Math.max(0, t - 0.65) ** 2 * 3;
    return [[-w * 1.05, top, z], [-w, top - 0.12, z], [-w * 0.82, keel + 0.24, z], [0, keel, z], [w * 0.82, keel + 0.24, z], [w, top - 0.12, z], [w * 1.05, top, z]];
  });
  m.loft(rows, (r, i) => (i === 0 || i === 5 ? '#f3e6c8' : i === 1 || i === 4 ? paint : '#6d4c38'));
  m.loft([rows[0].slice(0, 4), rows[0].slice(3).reverse()], paint);
  m.box(0, 0.3, -0.2, 1.3, 0.06, 3.2, '#c49a68');
  for (const z of [-1.3, 0.1, 1]) m.box(0, 0.5, z, 1.62 - Math.max(0, z) * 0.35, 0.07, 0.3, '#a97a50');
  m.tube([[0, 0.3, 0.75], [0, 4.6, 0.6]], () => 0.055, 6, WOOD);
  m.tube([[0, 1.25, 0.6], [0, 1.35, -1.9]], () => 0.13, 7, '#efe1c2');
  for (const s of [-1, 1]) m.tube([[0, 4.3, 0.6], [s * 0.88, 0.75, -0.1]], () => 0.013, 4, '#ded4bd');
  m.tube([[-0.45, 0.62, -1.9], [-0.35, 0.7, 1.3]], () => 0.035, 5, '#d8b26a');
}));

/** `work` 0..1 bends the figure to the rake; `wave` lifts the free arm; `stride` swings the walk. */
export function poseCockler(out, f, time) {
  const swing = Math.sin(f.stride * 2.1) * 0.6 * f.pace;
  const dig = f.work * (0.42 + Math.sin(time * 2.4 + f.seed) * 0.13);
  const root = pose(f.x, f.y, f.z, f.yaw, 0, 0, f.size);
  const upper = multiply(root, pose(0, 0.72, 0, 0, dig));
  const look = FOLK[f.look % FOLK.length];
  out.push({ builder: look.body, matrix: multiply(upper, pose(0, -0.72, 0)) });
  for (const s of [-1, 1]) out.push({ builder: leg, matrix: multiply(root, pose(s * 0.13, 0.76, 0, 0, swing * s)) });
  const up = f.wave > 0.02 ? -2.5 * f.wave : 0;
  out.push({ builder: look.arm, matrix: multiply(upper, pose(-0.31, 0.68, 0, 0, up || -f.work * 1.1 - swing * 0.8, f.wave * Math.sin(time * 8) * 0.35 - 0.12)) });
  out.push({ builder: look.arm, matrix: multiply(upper, pose(0.31, 0.68, 0, 0, -0.7 - f.work * 0.35, 0.1)) });
  const reach = Math.sin(time * 2.4 + f.seed) * 0.16 * f.work;
  out.push({ builder: rake, matrix: multiply(root, pose(0.36, 1.42 - f.work * 0.12, 0.42 + reach, 0, -0.55 * f.work)) });
  if (f.work > 0.5) out.push({ builder: basket, matrix: multiply(root, pose(-0.95, 0, 0.35)) });
}

export function poseShorebird(out, b, time) {
  const flying = b.flying;
  const nod = flying ? 0 : Math.max(0, Math.sin(time * 3.1 + b.seed * 9)) ** 6 * 0.85;
  const root = pose(b.x, b.y + (flying ? 0 : 0.5), b.z, b.yaw, flying ? -b.vy * 0.05 : nod, flying ? b.bank : 0, 1.4);
  out.push({ builder: birdBody, matrix: root });
  if (!flying) {
    out.push({ builder: birdLegs, matrix: pose(b.x, b.y + 0.5, b.z, b.yaw, 0, 0, 1.4) });
    return;
  }
  const flap = Math.sin(time * 17 + b.seed * 7) * 0.75 + 0.15;
  out.push({ builder: birdWing, matrix: multiply(root, pose(0.1, 0.06, 0, 0, 0, flap)) });
  out.push({ builder: birdWing, matrix: multiply(root, pose(-0.1, 0.06, 0, 0, 0, -flap, -1, 1, 1)) });
}

export function poseSkiff(out, s, time) {
  const rock = s.afloat * Math.sin(time * 1.3 + s.seed) * 0.07;
  out.push({ builder: skiffHulls[s.look % 3], matrix: pose(s.x, s.y + s.afloat * Math.sin(time * 1.1 + s.seed) * 0.06, s.z, s.yaw + s.afloat * Math.sin(time * 0.23 + s.seed) * 0.35, rock * 0.5, (1 - s.afloat) * 0.33 + rock, 1.35), radius: 7 });
}
