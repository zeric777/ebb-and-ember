// The camera behind the traveller: near and low on foot, further back and wider at speed, never under
// the ground or the sea, and slowly swinging round behind the cart when the mouse is left alone.
import { clamp, damp, dampAngle } from '../engine/math.js';

export function createFollowCamera(yaw) {
  const camera = { yaw, pitch: 0.2, zoom: 1, distance: 7, lift: 2, fov: 1.0, idle: 0, eye: [0, 10, 0], target: [0, 0, 0], shake: 0 };
  const focus = [0, 0, 0];
  let settled = false;

  function step(dt, rider, mouse, terrain, sea) {
    if (mouse.dx || mouse.dy) camera.idle = 0;
    else camera.idle += dt;
    camera.yaw -= mouse.dx * 0.0026;
    camera.pitch = clamp(camera.pitch + mouse.dy * 0.0022, -0.42, 1.25);
    camera.zoom = clamp(camera.zoom * (1 + mouse.wheel * 0.09), 0.55, 2.4);
    const pace = Math.abs(rider.speed);
    if (rider.riding && camera.idle > 1.3 && pace > 2) {
      camera.yaw = dampAngle(camera.yaw, rider.yaw, 1.5, dt);
      camera.pitch = damp(camera.pitch, 0.17, 0.8, dt);
    }
    const distance = (rider.riding ? 11.5 + pace * 0.13 : rider.gliding ? 9.5 : 6.6 + pace * 0.09) * camera.zoom;
    camera.distance = damp(camera.distance, distance, 2.6, dt);
    camera.lift = damp(camera.lift, rider.riding ? 3 : 1.95, 3, dt);
    camera.fov = damp(camera.fov, 1.0 + clamp(pace / 27, 0, 1) * 0.17, 2, dt);
    const follow = settled ? 1 - Math.exp(-14 * dt) : 1;
    settled = true;
    [rider.x, rider.y, rider.z].forEach((v, i) => {
      focus[i] += (v - focus[i]) * follow;
    });
    place(terrain, sea);
  }

  function place(terrain, sea) {
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    const dir = [Math.sin(camera.yaw) * cp, -sp, Math.cos(camera.yaw) * cp];
    const pivot = [focus[0], focus[1] + camera.lift, focus[2]];
    let reach = camera.distance;
    // Walk outwards and stop short of any hillside between the traveller and the lens.
    for (let d = 1; d <= camera.distance; d += 0.5) {
      const y = pivot[1] - dir[1] * d;
      if (y < terrain.height(pivot[0] - dir[0] * d, pivot[2] - dir[2] * d) + 0.35) {
        reach = Math.max(1.4, d - 0.5);
        break;
      }
    }
    const eye = pivot.map((v, i) => v - dir[i] * reach);
    eye[1] = Math.max(eye[1], terrain.height(eye[0], eye[2]) + 0.45, sea + 0.4);
    if (camera.shake > 0) {
      camera.shake = Math.max(0, camera.shake - 0.02);
      eye[1] += Math.sin(camera.shake * 60) * camera.shake * 0.25;
    }
    camera.eye = eye;
    camera.target = [eye[0] + dir[0] * 10, eye[1] + dir[1] * 10, eye[2] + dir[2] * 10];
  }

  return Object.assign(camera, {
    step, place,
    jumpTo(rider) {
      focus[0] = rider.x;
      focus[1] = rider.y;
      focus[2] = rider.z;
      settled = true;
    },
  });
}
