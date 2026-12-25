// The moving figures: Wick and his lantern staff, the seven keepers, the Sandpiper and the gulls,
// each posed from its state every frame.
import { multiply, pose, poseOnSurface, transformPoint } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';

const SKIN = '#e8b98f', BOOT = '#3b2d2a', WOOD = '#7b573c';

export function coatedFigure(coat, hat, scarf, pack) {
  return buildMesh((m) => {
    m.lathe(0, 0, [[0.5, 0.37], [0.92, 0.29], [1.34, 0.25], [1.5, 0.13]], 9, coat);
    m.lathe(0, 0, [[0.98, 0.3], [1.05, 0.3]], 9, BOOT);
    m.lathe(0, 0, [[1.4, 0.19], [1.46, 0.23], [1.56, 0.16]], 9, scarf);
    m.blob(0, 1.7, 0.01, 0.17, 0.2, 0.18, SKIN, 0, Math.random, 5, 8);
    m.lathe(0, 0, [[1.74, 0.44], [1.79, 0.42], [1.82, 0.23], [1.99, 0.18], [2.03, 0]], 10, hat);
    m.lathe(0, 0, [[1.82, 0.235], [1.87, 0.225]], 10, scarf);
    if (pack) {
      m.box(0, 0.88, -0.36, 0.46, 0.52, 0.28, '#7a4f35', 0.9);
      m.box(0, 1.02, -0.52, 0.32, 0.24, 0.08, '#8f6344');
      m.tube([[-0.34, 0.8, -0.38], [0.34, 0.8, -0.38]], () => 0.12, 7, '#3f7f92');
    }
  });
}

export const leg = buildMesh((m) => {
  m.box(0, -0.62, 0, 0.17, 0.62, 0.19, '#46546b');
  m.box(0, -0.74, 0.05, 0.2, 0.26, 0.34, BOOT);
});
export const arm = (coat) => buildMesh((m) => {
  m.box(0, -0.5, 0, 0.14, 0.52, 0.15, coat, 1.15);
  m.box(0, -0.6, 0, 0.11, 0.11, 0.12, SKIN);
});
const ribbon = buildMesh((m) => m.box(0, -0.075, 0.13, 0.03, 0.15, 0.3, '#d64f38'));
const cloak = buildMesh((m) => {
  for (const side of [-1, 1]) {
    m.loft([0, 1, 2, 3].map((i) => {
      const x = side * i * 0.62;
      return [[x, 0.1 - i * i * 0.05, 0.42 - i * 0.07], [x, 0.24 - i * i * 0.06, 0], [x, 0.05 - i * i * 0.05, -0.85 + i * 0.13]];
    }), (r, i) => ['#d9682d', '#e88a36', '#c44c2c', '#f0a94a'][(r + i) % 4]);
  }
});
const staff = buildMesh((m) => {
  m.box(0, -0.9, 0, 0.055, 2.75, 0.055, WOOD);
  m.tube([[0, 1.84, 0], [0, 2.02, 0.16], [0, 1.96, 0.36]], () => 0.026, 5, WOOD);
});
const lantern = buildMesh((m) => {
  m.lathe(0, 0, [[-0.02, 0.02], [-0.1, 0.16], [-0.13, 0.13]], 6, '#2f8f92');
  for (let i = 0; i < 4; i += 1) m.box([0.09, -0.09, 0.09, -0.09][i], -0.4, [0.09, 0.09, -0.09, -0.09][i], 0.025, 0.28, 0.025, '#2b2a2c');
  m.lathe(0, 0, [[-0.46, 0], [-0.46, 0.14], [-0.39, 0.12], [-0.39, 0]], 6, '#2b2a2c');
});
const ember = buildMesh((m) => m.lit(1, () => m.blob(0, -0.26, 0, 0.07, 0.12, 0.07, '#ffb347', 0, Math.random, 4, 6)));

const COAT = '#e2a32c';
const wickBody = coatedFigure(COAT, '#33586a', '#d64f38', true);
const wickArm = arm(COAT);

const hull = buildMesh((m) => {
  const rows = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, z = -2.5 + t * 5.3;
    const w = 1.02 * Math.sin(Math.min(1, 0.36 + t * 0.9) * Math.PI * 0.5) * (t > 0.55 ? 1 - ((t - 0.55) / 0.45) ** 2 * 0.95 : 1);
    const top = 1.12 + (t - 0.35) ** 2 * 0.95, keel = 0.34 + Math.max(0, t - 0.7) ** 2 * 5;
    return [[-w * 1.06, top, z], [-w, top - 0.13, z], [-w * 0.9, keel + 0.34, z], [0, keel, z], [w * 0.9, keel + 0.34, z], [w, top - 0.13, z], [w * 1.06, top, z]];
  });
  m.loft(rows, (r, i) => (i === 0 || i === 5 ? '#f3e6c8' : i === 1 || i === 4 ? '#2f8f92' : '#8a5a3c'));
  m.loft([rows[0].slice(0, 4), rows[0].slice(3).reverse()], '#2f8f92');
  m.box(0, 0.78, -0.2, 1.7, 0.08, 4, '#c49a68');
  m.box(0, 0.86, -1.3, 1.5, 0.3, 0.5, WOOD);
  m.box(0, 0.86, 1, 0.9, 0.5, 0.7, '#a97a50');
  m.tube([[-0.45, 0.96, -2.1], [0.45, 0.96, -2.1]], () => 0.2, 7, '#d8b26a');
  m.tube([[-1.55, 0.72, -1.35], [1.55, 0.72, -1.35]], () => 0.06, 5, '#4b3a31');
  m.tube([[0, 0.7, 2.3], [0, 0.42, 2.45]], () => 0.07, 5, '#4b3a31');
  m.tube([[0, 0.8, 0.55], [0, 8.3, 0.4]], (t) => 0.1 - t * 0.045, 7, WOOD);
  m.tube([[0, 7.9, 0.4], [0, 1.4, 2.75]], () => 0.014, 4, '#ded4bd');
  for (const s of [-1, 1]) m.tube([[0, 7.6, 0.4], [s * 0.98, 1.1, -0.35]], () => 0.014, 4, '#ded4bd');
  m.tube([[0, 1, -2.4], [0, 2.5, -2.75]], () => 0.035, 5, WOOD);
});
const wheel = buildMesh((m) => {
  m.tube(Array.from({ length: 17 }, (_, i) => [0, Math.cos((i / 16) * Math.PI * 2) * 0.66, Math.sin((i / 16) * Math.PI * 2) * 0.66]), () => 0.095, 5, '#4a3930');
  for (let i = 0; i < 4; i += 1) m.at(pose(0, 0, 0, 0, (i * Math.PI) / 4), () => m.box(0, -0.62, 0, 0.05, 1.24, 0.07, '#e8d6ae'));
  m.box(0, -0.1, 0, 0.26, 0.2, 0.2, '#c08a43');
});
/** The sail in its own frame: mast at the origin, boom running aft (-z), belly along +x. */
const sail = buildMesh((m) => {
  const rows = Array.from({ length: 9 }, (_, r) => {
    const t = r / 8, foot = 3.7 * (1 - t) ** 0.82 + 0.12;
    return Array.from({ length: 7 }, (_, i) => {
      const u = i / 6;
      return [Math.sin(u * Math.PI) ** 0.8 * (1 - t * 0.55) * 0.95, 1.35 + t * 6.2 + u * (1 - t) * 0.35, -0.1 - u * foot];
    });
  });
  m.loft(rows, (r, i) => (r === 2 || r === 3 ? '#d9553c' : r === 5 ? '#e8a53a' : (r + i) % 5 === 0 ? '#efe1c2' : '#f8eed6'));
  m.tube([[0, 1.3, 0], [0, 1.62, -3.9]], () => 0.06, 6, WOOD);
});
const pennant = buildMesh((m) => m.loft([[[0, 0.16, 0], [0, -0.16, 0]], [[0.06, 0.12, 0.6], [0.06, -0.12, 0.6]], [[-0.05, 0.02, 1.3], [-0.05, -0.02, 1.3]]], '#e8a53a'));

const gullBody = buildMesh((m) => {
  m.blob(0, 0, 0, 0.13, 0.11, 0.42, '#f7f7f2', 0, Math.random, 4, 6);
  m.box(0, -0.02, 0.42, 0.05, 0.05, 0.16, '#eda43a');
});
const gullWing = buildMesh((m) => m.loft([[[0, 0, 0.16], [0, 0, -0.14]], [[0.5, 0.1, 0.14], [0.5, 0.1, -0.12]], [[1.05, 0.02, -0.04], [1.05, 0.02, -0.14]]], (r) => (r === 0 ? '#eef1f2' : '#8b979f')));

const KEEPER_LOOKS = {
  hearth: ['#5b6f86', '#8c3f34', '#f0d9a6'], mill: ['#c9a14a', '#f3ead4', '#b9503c'], whale: ['#6fa9a3', '#e6d9b8', '#d9774a'], rust: ['#6d7a3f', '#54392a', '#e88a36'],
  bell: ['#4f5f7f', '#2c3642', '#a9c8ff'], red: ['#a9503c', '#e2b98c', '#3f7f92'], skarn: ['#6a5a8c', '#39324f', '#f0d27a'],
};
const keepers = Object.fromEntries(Object.entries(KEEPER_LOOKS).map(([id, look]) => [id, { body: coatedFigure(...look, false), arm: arm(look[0]) }]));

export function poseKeeper(out, id, x, y, z, yaw, time) {
  const base = pose(x, y, z, yaw, 0, 0, 1.12);
  const breathe = Math.sin(time * 1.6 + x) * 0.04;
  const figure = keepers[id];
  out.push({ builder: figure.body, matrix: base });
  for (const s of [-1, 1]) {
    out.push({ builder: leg, matrix: multiply(base, pose(s * 0.13, 0.76, 0)) });
    out.push({ builder: figure.arm, matrix: multiply(base, pose(s * 0.31, 1.4, 0, 0, s > 0 ? -0.35 + breathe : breathe, s * 0.14)) });
  }
}

const SCARF = 6;
export function createFigures() {
  const tail = Array.from({ length: SCARF }, () => [0, 0, 0]);
  let settled = false;

  /** Pose Wick and return where his lantern hangs. `seat` is the cart's matrix while he rides. */
  function poseWick(out, w, options) {
    const { time, seat, tide, lit, gliding, dt } = options;
    const run = Math.min(1, w.speed / 6);
    const swing = seat ? 0 : Math.sin(w.stride * 1.55) * (0.25 + run * 0.6) * Math.min(1, w.speed);
    const bob = seat ? 0 : Math.abs(Math.cos(w.stride * 1.55)) * 0.07 * run - w.landed * 0.18;
    const lean = seat ? 0 : w.swimming ? 0.9 : gliding ? 0.75 : run * 0.15;
    const root = seat ? multiply(seat, pose(0, 0.42, -1.25, 0, -0.06, 0, 1.12)) : pose(w.x, w.y + bob + (w.swimming ? 0.35 + Math.sin(time * 2.2) * 0.06 : 0), w.z, w.yaw, lean, 0, 1.12);
    out.push({ builder: wickBody, matrix: root });
    for (const s of [-1, 1]) {
      const kick = seat ? -1.35 : gliding ? 0.35 + s * 0.08 : w.swimming ? Math.sin(time * 6 + s) * 0.35 : w.grounded ? swing * s : 0.5 * s;
      out.push({ builder: leg, matrix: multiply(root, pose(s * 0.13, 0.76, 0, 0, kick, 0)) });
    }
    const left = seat ? -0.95 : gliding ? 0 : swing * 0.9;
    out.push({ builder: wickArm, matrix: multiply(root, pose(-0.31, 1.4, 0, 0, left, gliding ? -1.45 : -0.12)) });
    out.push({ builder: wickArm, matrix: multiply(root, pose(0.31, 1.4, 0, 0, seat ? -1.1 : gliding ? 0 : -0.95 - swing * 0.12, gliding ? 1.45 : 0.1)) });
    if (gliding) out.push({ builder: cloak, matrix: multiply(root, pose(0, 1.42, -0.1, 0, Math.sin(time * 9) * 0.03, 0)) });
    const hand = multiply(root, seat ? pose(0.78, 0.95, -0.7, 0, -0.12, -0.05) : pose(0.42, 1.0, gliding ? 0.1 : 0.42, 0, gliding ? 0.4 : 0.14 + swing * 0.08, -0.07));
    out.push({ builder: staff, matrix: hand });
    const tip = transformPoint(hand, 0, 1.94, 0.36);
    const hang = pose(tip[0], tip[1], tip[2], w.yaw, Math.sin(time * 2.3 + w.stride) * (0.08 + run * 0.16), Math.sin(time * 1.7) * 0.07 + tide.windX * 0.04, 1.15);
    out.push({ builder: lantern, matrix: hang });
    if (lit) out.push({ builder: ember, matrix: hang });

    // The scarf is a short chain dragged behind the neck by motion and wind.
    const neck = transformPoint(root, 0.05, 1.47, -0.17);
    const link = 0.24;
    tail.forEach((p, i) => {
      if (!settled) p.splice(0, 3, neck[0], neck[1] - i * link, neck[2]);
      p[0] += (tide.windX * 2.2 + Math.sin(time * 7 - i) * 0.35) * dt;
      p[1] += (-1.7 + Math.sin(time * 5.3 - i * 1.1) * 0.9) * dt;
      p[2] += (tide.windZ * 2.2 + Math.cos(time * 6.1 - i) * 0.35) * dt;
      const q = i === 0 ? neck : tail[i - 1];
      const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1;
      const dx = (p[0] - q[0]) / d, dy = (p[1] - q[1]) / d, dz = (p[2] - q[2]) / d;
      p[0] = q[0] + dx * link;
      p[1] = q[1] + dy * link;
      p[2] = q[2] + dz * link;
      out.push({ builder: ribbon, matrix: pose(q[0], q[1], q[2], Math.atan2(dx, dz), -Math.asin(Math.max(-1, Math.min(1, dy))), 0, 1 - i * 0.07) });
    });
    settled = true;
    return transformPoint(hang, 0, -0.26, 0);
  }

  function poseCart(out, c, tide, time) {
    const root = poseOnSurface(c.x, c.y, c.z, c.yaw, c.normal, c.roll);
    out.push({ builder: hull, matrix: root, radius: 9 });
    const turn = c.wheel / 0.7;
    const up = c.afloat ? 0.5 : 0;
    for (const s of [-1, 1]) out.push({ builder: wheel, matrix: multiply(root, pose(s * 1.5, 0.72 + up, -1.35, 0, turn, 0, 1.06)) });
    out.push({ builder: wheel, matrix: multiply(root, multiply(pose(0, 0.44 + up * 0.7, 2.5, -c.turn * 0.4), pose(0, 0, 0, 0, turn * 1.6, 0, 0.64))) });
    out.push({ builder: sail, matrix: multiply(root, pose(0, 0, 0.5, c.sail, 0, 0, c.belly + Math.sin(time * 5) * 0.02 + 0.001, 1, 1)), radius: 9 });
    const top = transformPoint(root, 0, 8.3, 0.4);
    out.push({ builder: pennant, matrix: pose(top[0], top[1], top[2], tide.wind + Math.sin(time * 5) * 0.12, 0.05) });
    const lamp = transformPoint(root, 0, 2.5, -2.75);
    out.push({ builder: lantern, matrix: pose(lamp[0], lamp[1] + 0.05, lamp[2], c.yaw) });
    return { root, lamp: [lamp[0], lamp[1] - 0.2, lamp[2]] };
  }

  function poseGull(out, x, y, z, yaw, time, bank) {
    const root = pose(x, y, z, yaw, 0, bank, 1.5);
    const flap = Math.sin(time * 5) * 0.4 * Math.max(0, Math.sin(time * 0.6)) + 0.12;
    out.push({ builder: gullBody, matrix: root });
    out.push({ builder: gullWing, matrix: multiply(root, pose(0.08, 0.04, 0, 0, 0, flap)) });
    out.push({ builder: gullWing, matrix: multiply(root, pose(-0.08, 0.04, 0, 0, 0, -flap, -1, 1, 1)) });
  }

  return { poseWick, poseCart, poseGull };
}
