// Round walls in a grid of buckets: trunks, rocks, houses and landmark feet that bodies slide around.
const BUCKET = 20;

export function createWalls(circles) {
  const buckets = new Map();
  const key = (x, z) => Math.floor(x / BUCKET) * 4096 + Math.floor(z / BUCKET);
  for (const c of circles) {
    const [x, z, r] = c;
    for (let bx = Math.floor((x - r - 2) / BUCKET); bx <= Math.floor((x + r + 2) / BUCKET); bx += 1) {
      for (let bz = Math.floor((z - r - 2) / BUCKET); bz <= Math.floor((z + r + 2) / BUCKET); bz += 1) {
        const k = bx * 4096 + bz;
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(c);
      }
    }
  }
  return {
    /** Push a body of `radius` out of anything it overlaps; true when it touched something. */
    resolve(body, radius) {
      let touched = false;
      for (const [x, z, r] of buckets.get(key(body.x, body.z)) ?? []) {
        const dx = body.x - x, dz = body.z - z, d = Math.hypot(dx, dz), reach = r + radius;
        if (d >= reach || d === 0) continue;
        body.x = x + (dx / d) * reach;
        body.z = z + (dz / d) * reach;
        touched = true;
      }
      return touched;
    },
  };
}
