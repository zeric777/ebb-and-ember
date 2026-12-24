// The Sandpiper: three wheels, a hull and one sail. It rolls on land, floats on the sea, runs fastest
// on hard wet sand and with the wind on its beam, and pedals along slowly when the wind says no.
import { CART } from '../config.js';
import { clamp, damp, dampAngle, smoothstep, wrapAngle } from '../engine/math.js';

/** How well the sail draws, by the angle between the bow and where the wind is going. */
export function sailDraw(heading, windTo) {
  const off = Math.abs(wrapAngle(heading - windTo));
  return off < Math.PI / 2 ? 0.8 + 0.2 * Math.sin(off) : 1 - 0.9 * smoothstep(Math.PI * 0.56, Math.PI * 0.84, off);
}

export function createSailCart(start) {
  const c = { x: start.x, y: 0, z: start.z, yaw: start.yaw, speed: 0, vy: 0, turn: 0, lean: 0, roll: 0, sail: 0.4, belly: 0.3, afloat: false, normal: [0, 1, 0], draw: 0, onSand: false, bumped: 0, airborne: false, wheel: 0, riding: true };

  function step(dt, control, world) {
    const { terrain, walls, tide, gifts, time } = world;
    const sea = tide.level;
    const ground = terrain.height(c.x, c.z);
    c.afloat = ground < sea - 0.45;
    c.onSand = !c.afloat && ground < 2.6;
    const road = terrain.roadDistance(c.x, c.z) < 5;
    c.draw = sailDraw(c.yaw, tide.wind);

    const broad = gifts.has('sail') ? CART.broadSail : 1;
    let push = 0;
    if (control.throttle > 0) push = CART.pedal * (c.afloat ? 0.8 : 1) + CART.thrust * c.draw * tide.gust * broad;
    else if (control.throttle < 0) push = c.speed > 0.5 ? -13 : -CART.reverse;
    if (c.onSand) push *= CART.sandBonus;
    const drag = c.afloat ? CART.waterDrag : c.onSand || road ? CART.drag : CART.drag * 1.5;
    const n = terrain.normal(c.x, c.z);
    const dirX = Math.sin(c.yaw), dirZ = Math.cos(c.yaw);
    const climb = -(n[0] * dirX + n[2] * dirZ) / n[1];
    if (!c.afloat && !c.airborne) push -= climb * 9;
    c.speed += (push - c.speed * drag) * dt;
    if (control.throttle === 0) c.speed = damp(c.speed, 0, c.afloat ? 0.35 : 0.8, dt);
    c.speed = clamp(c.speed, -4, CART.maxSpeed * (c.onSand ? 1.15 : 1));

    const bite = clamp(Math.abs(c.speed) / 5, 0, 1) * Math.sign(c.speed || 1) * (1 - clamp(Math.abs(c.speed) / 60, 0, 0.5));
    c.turn = damp(c.turn, control.steer * CART.steer * bite * (c.afloat ? 0.8 : 1), 5, dt);
    c.yaw -= c.turn * dt;

    const oldX = c.x, oldZ = c.z;
    c.x = clamp(c.x + dirX * c.speed * dt, -1250, 1250);
    c.z = clamp(c.z + dirZ * c.speed * dt, -1250, 1250);
    const ahead = terrain.height(c.x + dirX * Math.sign(c.speed) * 1.6, c.z + dirZ * Math.sign(c.speed) * 1.6);
    const wall = ahead > sea && (ahead - Math.max(terrain.height(oldX, oldZ), sea - 0.4)) / 1.6 > CART.steep + 0.25;
    c.bumped = 0;
    if (wall && !c.airborne) {
      c.x = oldX;
      c.z = oldZ;
      c.bumped = Math.abs(c.speed);
      c.speed *= -0.2;
    }
    if (walls.resolve(c, 1.3)) {
      c.bumped = Math.max(c.bumped, Math.abs(c.speed) * 0.6);
      c.speed *= 0.86;
    }

    const land = terrain.height(c.x, c.z);
    const swell = Math.sin(time * 1.3 + c.x * 0.09) * 0.1 + Math.sin(time * 0.9 + c.z * 0.12) * 0.08;
    const rest = Math.max(land, sea - 0.45 + swell);
    c.vy -= 17 * dt;
    c.y += c.vy * dt;
    c.airborne = c.y > rest + 0.35;
    if (c.y <= rest || (c.vy <= 0 && c.y - rest < 0.3 && Math.abs(c.speed) < 14)) {
      if (c.y < rest) c.y = c.afloat ? damp(c.y, rest, 9, dt) : rest;
      else c.y = damp(c.y, rest, 14, dt);
      c.vy = c.afloat ? 0 : Math.max(0, clamp(((rest - terrain.height(oldX, oldZ)) / Math.max(dt, 0.001)) * 0.55, 0, 7));
    }
    const want = c.afloat ? [Math.sin(time * 1.1) * 0.05, 1, Math.cos(time * 0.9) * 0.05] : terrain.normal(c.x, c.z);
    for (let i = 0; i < 3; i += 1) c.normal[i] = damp(c.normal[i], want[i], 8, dt);

    // The boom swings to the lee side; a hard-drawing sail bellies out and heels the hull.
    const across = wrapAngle(tide.wind - c.yaw);
    const side = Math.sin(across) >= 0 ? 1 : -1;
    const open = clamp((Math.PI - Math.abs(across)) * 0.44, 0.12, 1.15);
    c.sail = dampAngle(c.sail, -side * open, 3, dt);
    c.belly = damp(c.belly, side * (control.throttle > 0 ? 0.35 + c.draw * 0.8 : 0.25), 3, dt);
    c.roll = damp(c.roll, -side * c.draw * (control.throttle > 0 ? 0.09 : 0.02) + c.turn * clamp(c.speed / 26, 0, 1) * 0.16, 3.5, dt);
    c.wheel += c.speed * dt;
  }

  return Object.assign(c, { step });
}
