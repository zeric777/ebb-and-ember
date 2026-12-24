// Vectors, 4x4 matrices (column-major), seeded randomness and noise: the only maths the game needs.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach: the share of the gap closed in dt at `rate` per second. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

export function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const o = new Float32Array(16);
  o[0] = f / aspect;
  o[5] = f;
  o[10] = (far + near) / (near - far);
  o[11] = -1;
  o[14] = (2 * far * near) / (near - far);
  return o;
}

export function orthographic(half, near, far) {
  const o = new Float32Array(16);
  o[0] = 1 / half;
  o[5] = 1 / half;
  o[10] = -2 / (far - near);
  o[14] = -(far + near) / (far - near);
  o[15] = 1;
  return o;
}

export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export function invert(m) {
  const o = new Float32Array(16);
  const b = [];
  for (const [i, j] of [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]) b.push(m[i] * m[4 + j] - m[j] * m[4 + i]);
  for (const [i, j] of [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]) b.push(m[8 + i] * m[12 + j] - m[8 + j] * m[12 + i]);
  const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
  o[0] = (m[5] * b[11] - m[6] * b[10] + m[7] * b[9]) * d;
  o[1] = (m[2] * b[10] - m[1] * b[11] - m[3] * b[9]) * d;
  o[2] = (m[13] * b[5] - m[14] * b[4] + m[15] * b[3]) * d;
  o[3] = (m[10] * b[4] - m[9] * b[5] - m[11] * b[3]) * d;
  o[4] = (m[6] * b[8] - m[4] * b[11] - m[7] * b[7]) * d;
  o[5] = (m[0] * b[11] - m[2] * b[8] + m[3] * b[7]) * d;
  o[6] = (m[14] * b[2] - m[12] * b[5] - m[15] * b[1]) * d;
  o[7] = (m[8] * b[5] - m[10] * b[2] + m[11] * b[1]) * d;
  o[8] = (m[4] * b[10] - m[5] * b[8] + m[7] * b[6]) * d;
  o[9] = (m[1] * b[8] - m[0] * b[10] - m[3] * b[6]) * d;
  o[10] = (m[12] * b[4] - m[13] * b[2] + m[15] * b[0]) * d;
  o[11] = (m[9] * b[2] - m[8] * b[4] - m[11] * b[0]) * d;
  o[12] = (m[5] * b[7] - m[4] * b[9] - m[6] * b[6]) * d;
  o[13] = (m[0] * b[9] - m[1] * b[7] + m[2] * b[6]) * d;
  o[14] = (m[13] * b[1] - m[12] * b[3] - m[14] * b[0]) * d;
  o[15] = (m[8] * b[3] - m[9] * b[1] + m[10] * b[0]) * d;
  return o;
}

/** Translate, then rotate by yaw (Y), pitch (X) and roll (Z), then scale. */
export function pose(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
  const cy = Math.cos(yaw), sny = Math.sin(yaw), cx = Math.cos(pitch), snx = Math.sin(pitch), cz = Math.cos(roll), snz = Math.sin(roll);
  return new Float32Array([
    (cy * cz + sny * snx * snz) * sx, cx * snz * sx, (-sny * cz + cy * snx * snz) * sx, 0,
    (-cy * snz + sny * snx * cz) * sy, cx * cz * sy, (sny * snz + cy * snx * cz) * sy, 0,
    sny * cx * sz, -snx * sz, cy * cx * sz, 0,
    x, y, z, 1,
  ]);
}

/** A pose standing on a surface: +Y along `normal`, +Z along the heading `yaw` projected onto it. */
export function poseOnSurface(x, y, z, yaw, normal, roll = 0) {
  const up = normalize(normal);
  const f0 = [Math.sin(yaw), 0, Math.cos(yaw)];
  const right = normalize(cross(up, f0));
  const f = cross(right, up);
  const base = new Float32Array([right[0], right[1], right[2], 0, up[0], up[1], up[2], 0, f[0], f[1], f[2], 0, x, y, z, 1]);
  return roll === 0 ? base : multiply(base, pose(0, 0, 0, 0, 0, roll));
}

export const transformPoint = (m, x, y, z) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];

/** The six planes of a view-projection matrix, for culling. */
export function frustumPlanes(m) {
  const planes = [];
  for (let axis = 0; axis < 3; axis += 1) {
    for (const sign of [1, -1]) {
      const p = [m[3] + sign * m[axis], m[7] + sign * m[4 + axis], m[11] + sign * m[8 + axis], m[15] + sign * m[12 + axis]];
      const l = Math.hypot(p[0], p[1], p[2]);
      planes.push([p[0] / l, p[1] / l, p[2] / l, p[3] / l]);
    }
  }
  return planes;
}

export function sphereVisible(planes, x, y, z, radius) {
  for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -radius) return false;
  return true;
}

export function createRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in -1..1. */
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const top = lerp(lattice(ix, iz, seed), lattice(ix + 1, iz, seed), u);
  const bottom = lerp(lattice(ix, iz + 1, seed), lattice(ix + 1, iz + 1, seed), u);
  return lerp(top, bottom, v) * 2 - 1;
}

export function fractal(x, z, octaves, seed = 0) {
  let sum = 0, amplitude = 0.5, total = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise2(x, z, seed + i) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    const nx = x * 1.62 + z * 1.18;
    z = z * 1.62 - x * 1.18;
    x = nx;
  }
  return sum / total;
}
