// Builds every model in the game out of code: faceted boxes, tapered columns, blobs, lofts and
// ribbons, merged into one float array (position, normal, colour, glow). There are no model files.
import { cross, normalize, transformPoint } from './math.js';

const hexCache = new Map();
/** '#rrggbb' to sRGB floats; the shaders turn it linear. */
export function rgb(hex) {
  if (typeof hex !== 'string') return hex;
  if (!hexCache.has(hex)) hexCache.set(hex, [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255));
  return hexCache.get(hex);
}

export class MeshBuilder {
  constructor() {
    this.data = [];
    this.matrix = null;
    this.glow = 0;
  }

  /** Every shape added inside `build` is placed by `matrix`. */
  at(matrix, build) {
    const outer = this.matrix;
    this.matrix = matrix;
    build(this);
    this.matrix = outer;
    return this;
  }

  lit(glow, build) {
    this.glow = glow;
    build(this);
    this.glow = 0;
    return this;
  }

  triangle(a, b, c, color) {
    if (this.matrix) {
      a = transformPoint(this.matrix, ...a);
      b = transformPoint(this.matrix, ...b);
      c = transformPoint(this.matrix, ...c);
    }
    const n = normalize(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const k = rgb(color);
    for (const p of [a, b, c]) this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2], this.glow);
  }

  quad(a, b, c, d, color) {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
    return this;
  }

  /** A box centred on x, z with its base at y; `top` scales the upper face. */
  box(x, y, z, w, h, d, color, top = 1) {
    const a = w / 2, b = d / 2, u = a * top, v = b * top;
    const p = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - u, y + h, z - v], [x + u, y + h, z - v], [x + u, y + h, z + v], [x - u, y + h, z + v]];
    this.quad(p[3], p[2], p[6], p[7], color);
    this.quad(p[1], p[0], p[4], p[5], color);
    this.quad(p[2], p[1], p[5], p[6], color);
    this.quad(p[0], p[3], p[7], p[4], color);
    this.quad(p[7], p[6], p[5], p[4], color);
    this.quad(p[0], p[1], p[2], p[3], color);
    return this;
  }

  /** Stacked rings [height, radius, colour?] around a vertical axis: columns, cones, domes, hats. */
  lathe(x, z, rings, sides, color, twist = 0) {
    const ring = (r, i) => Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2 + twist * i;
      return [x + Math.sin(angle) * r[1], r[0], z + Math.cos(angle) * r[1]];
    });
    for (let i = 0; i + 1 < rings.length; i += 1) {
      const low = ring(rings[i], i), high = ring(rings[i + 1], i + 1);
      const c = rings[i][2] ?? color;
      for (let s = 0; s < sides; s += 1) {
        const n = (s + 1) % sides;
        if (rings[i][1] > 0.001) this.triangle(low[s], low[n], high[n], c);
        if (rings[i + 1][1] > 0.001) this.triangle(low[s], high[n], high[s], c);
      }
    }
    return this;
  }

  column(x, y, z, height, radius, topRadius, sides, color) {
    return this.lathe(x, z, [[y, 0], [y, radius], [y + height, topRadius], [y + height, 0]], sides, color);
  }

  /** A faceted boulder or leaf clump: a sphere whose points are pushed about by `rough`. */
  blob(x, y, z, rx, ry, rz, color, rough = 0, random = Math.random, bands = 5, sides = 7) {
    const point = [];
    for (let b = 0; b <= bands; b += 1) {
      const row = [];
      const polar = (b / bands) * Math.PI;
      for (let s = 0; s < sides; s += 1) {
        const pole = b === 0 || b === bands;
        const angle = ((s + (b % 2) * 0.5) / sides) * Math.PI * 2;
        const k = pole ? 1 : 1 + (random() - 0.5) * rough;
        row.push([x + Math.sin(polar) * Math.sin(angle) * rx * k, y + Math.cos(polar) * ry * k, z + Math.sin(polar) * Math.cos(angle) * rz * k]);
      }
      point.push(row);
    }
    const base = rgb(color);
    for (let b = 0; b < bands; b += 1) {
      for (let s = 0; s < sides; s += 1) {
        const n = (s + 1) % sides;
        const shade = 0.94 + random() * 0.12;
        const c = [base[0] * shade, base[1] * shade, base[2] * shade];
        const [a0, a1, b0, b1] = [point[b][s], point[b][n], point[b + 1][s], point[b + 1][n]];
        // Odd rows are turned half a step, so the diagonal swaps from row to row.
        if (b % 2 === 0) {
          this.triangle(a0, b0, a1, c);
          this.triangle(a1, b0, b1, c);
        } else {
          this.triangle(a0, b0, b1, c);
          this.triangle(a0, b1, a1, c);
        }
      }
    }
    return this;
  }

  /** A tube through `points`, its radius from `radius(t)`: ribs, roots, branches, arches. */
  tube(points, radius, sides, color, flat = 1) {
    let previous = null;
    for (let i = 0; i < points.length; i += 1) {
      const from = points[Math.max(0, i - 1)], to = points[Math.min(points.length - 1, i + 1)];
      const along = normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
      const side = normalize(cross(Math.abs(along[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], along));
      const up = cross(along, side);
      const t = i / (points.length - 1), r = Math.max(0.01, radius(t));
      const c = typeof color === 'function' ? color(t) : color;
      const ring = Array.from({ length: sides }, (_, s) => {
        const a = (s / sides) * Math.PI * 2, k = Math.cos(a) * r, m = Math.sin(a) * r * flat;
        return [points[i][0] + side[0] * k + up[0] * m, points[i][1] + side[1] * k + up[1] * m, points[i][2] + side[2] * k + up[2] * m];
      });
      if (previous) {
        for (let s = 0; s < sides; s += 1) {
          const n = (s + 1) % sides;
          this.quad(previous[s], previous[n], ring[n], ring[s], c);
        }
      }
      previous = ring;
    }
    return this;
  }

  /** Skin a list of equal-length point rows (a hull, a sail); `both` draws it from either side. */
  loft(rows, color, both = false) {
    for (let r = 0; r + 1 < rows.length; r += 1) {
      for (let i = 0; i + 1 < rows[r].length; i += 1) {
        const c = typeof color === 'function' ? color(r, i) : color;
        const [a, b, d, e] = [rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]];
        this.quad(a, b, d, e, c);
        if (both) this.quad(e, d, b, a, c);
      }
    }
    return this;
  }
}

export function buildMesh(build) {
  const builder = new MeshBuilder();
  build(builder);
  return builder;
}
