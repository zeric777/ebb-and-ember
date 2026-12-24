// Wick on foot: running with weight, jumping, wading, swimming, sliding off what is too steep and,
// with the Leaf Cloak, gliding.
import { WALK } from '../config.js';
import { clamp, damp, dampAngle } from '../engine/math.js';

export function createWalker(start) {
  const w = { x: start.x, y: 0, z: start.z, vx: 0, vy: 0, vz: 0, yaw: start.yaw, speed: 0, grounded: true, swimming: false, gliding: false, wading: 0, stride: 0, landed: 0, sliding: false, coyote: 0 };

  function step(dt, control, world) {
    const { terrain, walls, sea, gifts } = world;
    const ground = terrain.height(w.x, w.z);
    const depth = sea - ground;
    w.swimming = depth > WALK.swimDepth && w.y < sea - WALK.swimDepth + 0.35;
    w.wading = w.swimming ? 1 : clamp((sea - w.y) / WALK.swimDepth, 0, 1);

    // The keys push relative to where the camera looks.
    const length = Math.hypot(control.x, control.y);
    const s = Math.sin(control.yaw), c = Math.cos(control.yaw);
    let wishX = 0, wishZ = 0;
    if (length > 0) {
      wishX = (s * control.y - c * control.x) / length;
      wishZ = (c * control.y + s * control.x) / length;
      w.yaw = dampAngle(w.yaw, Math.atan2(wishX, wishZ), w.gliding ? 3 : 11, dt);
    }
    let top = control.sprint ? WALK.sprint : WALK.speed;
    if (w.swimming) top = WALK.swim;
    else top *= 1 - w.wading * WALK.wade;
    if (w.gliding) top = WALK.glideSpeed;
    const n = terrain.normal(w.x, w.z);
    const steepness = Math.hypot(n[0], n[2]) / n[1];
    const limit = gifts.has('boots') ? WALK.bootsSteep : WALK.steep;
    if (w.grounded) top *= 1 - clamp((-(wishX * n[0] + wishZ * n[2]) / n[1] - 0.25) * 0.5, 0, 0.55);
    const grip = w.grounded || w.swimming ? WALK.acceleration : 2.4;
    w.vx = damp(w.vx, wishX * top, grip, dt);
    w.vz = damp(w.vz, wishZ * top, grip, dt);
    w.sliding = w.grounded && steepness > limit && !w.swimming;
    if (w.sliding) {
      w.vx += n[0] * 34 * dt;
      w.vz += n[2] * 34 * dt;
    }

    w.coyote = w.grounded || w.swimming ? 0.12 : Math.max(0, w.coyote - dt);
    if (control.jump && w.coyote > 0 && !w.sliding) {
      w.vy = w.swimming ? WALK.jump * 0.6 : WALK.jump;
      w.grounded = false;
      w.coyote = 0;
    }
    w.gliding = gifts.has('cloak') && control.holdJump && !w.grounded && !w.swimming && w.vy < 0;
    w.vy -= WALK.gravity * dt;
    if (w.gliding) w.vy = Math.max(w.vy, -WALK.glideFall);

    w.x = clamp(w.x + w.vx * dt, -1260, 1260);
    w.z = clamp(w.z + w.vz * dt, -1260, 1260);
    walls.resolve(w, 0.45);
    w.y += w.vy * dt;

    const floor = terrain.height(w.x, w.z);
    const surface = sea - WALK.swimDepth;
    const wasUp = !w.grounded;
    const fall = w.vy;
    if (surface > floor && w.y < surface + 0.1) {
      w.y = damp(w.y, surface, 7, dt);
      w.vy = Math.max(w.vy, 0) * 0.9;
      w.grounded = false;
    } else if (w.y <= floor || (w.grounded && w.vy <= 0 && w.y - floor < 0.55)) {
      w.y = floor;
      w.vy = 0;
      w.grounded = true;
      if (wasUp && fall < -4) w.landed = clamp(-fall / 16, 0.2, 1);
    } else w.grounded = false;
    w.landed = Math.max(0, w.landed - dt * 3);
    w.speed = Math.hypot(w.vx, w.vz);
    w.stride += w.speed * dt * (w.swimming ? 1.6 : 1.25);
  }

  return Object.assign(w, { step });
}
