// The scenes behind ?shot=<name>: each puts the running game at a real moment of a journey (place,
// hour, tide, progress), lets it run a few seconds of its own simulation, and holds that frame.

const JOURNEY = { goal: 'skarn', lit: ['mill', 'whale', 'bell'], lamps: 0.6 };
export const SCENES = {
  /** Under sail on the bank road at the ebb: a cockler waves, sanderlings lift, Skarn waits ahead. */
  crossing: { ...JOURNEY, hour: 16.9, phase: 0.7, riding: true, x: -9, z: 312, air: 0, yaw: Math.PI - 0.03, look: [0.4, 0.14], zoom: 1.05, drive: 1, seconds: 2.75 },
  /** The chart unfolded on that same bank, its course laid to the same summit. */
  chart: { ...JOURNEY, hour: 16.75, phase: 0.7, riding: false, x: -14, z: 250, air: 0, yaw: Math.PI, look: [0, 0.1], zoom: 1, drive: 0, seconds: 0.5, screen: 'chart' },
  /** Off the summit of Skarn under the Leaf Cloak, the whole ring below. */
  glide: { goal: 'whale', lit: ['mill', 'bell', 'rust', 'skarn'], lamps: 0.7, hour: 9.3, phase: 0.68, riding: false, x: 52, z: -600, air: 146, yaw: 0.02, look: [0, 0.2], zoom: 0.95, drive: 1, seconds: 2.5 },
  /** After dark on foot, six beams turning over the water. */
  night: { goal: 'rust', lit: ['mill', 'whale', 'bell', 'red', 'skarn'], lamps: 0.8, hour: 20.6, phase: 0.75, riding: false, x: 60, z: -440, air: 0, yaw: -0.05, look: [0, 0.1], zoom: 1.1, drive: 1, seconds: 1 },
  /** Nightfall under the Drowned Belfry, the moment its beacon takes the ember and the others answer. */
  kindle: { goal: 'bell', kindle: true, lit: ['mill', 'whale', 'rust', 'red'], lamps: 0.8, hour: 19.4, phase: 0.62, riding: false, x: -22, z: 17, air: 0, yaw: 0.3, look: [0.1, 0.05], zoom: 1.4, drive: 0, seconds: 1 },
  /** The ring closed: all seven beams leaning in to meet above the Hearth. */
  ring: { goal: 'hearth', closed: true, lit: ['mill', 'whale', 'rust', 'bell', 'red', 'skarn'], lamps: 0.9, hour: 20.2, phase: 0.4, riding: false, x: 52, z: -600, air: 146, yaw: 0.02, look: [0, 0.12], zoom: 1, drive: 1, seconds: 1.5 },
};

/** Put the game into the scene; returns the controls to hold while it runs. */
export function stageScene(scene, { quest, walker, cart, camera, clock, tide, terrain }) {
  quest.staged = true;
  clock.hour = scene.hour;
  tide.phase = scene.phase;
  tide.refresh(clock.time);
  for (const b of quest.beacons) {
    b.lit = b.id === 'hearth' || scene.lit.includes(b.id);
    if (b.lit && b.gift) quest.gifts.add(b.gift);
    b.met = b.lit;
  }
  quest.goal = scene.goal;
  quest.closed = Boolean(scene.closed);
  quest.lamps.forEach((l, i) => { l.lit = ((i * 7) % 10) / 10 < scene.lamps; });
  quest.glass.forEach((g, i) => { g.taken = i % 3 === 0; });
  for (const id of ['hearth', 'moss', 'mill', 'gull', 'whale', 'bell', 'fern', 'cinder']) quest.explored.add(id);
  quest.fill(true);
  quest.flame *= 0.72;
  for (const body of [walker, cart]) {
    body.x = scene.x;
    body.z = scene.z;
    body.yaw = scene.yaw;
    body.y = Math.max(terrain.height(scene.x, scene.z), body === cart ? tide.level - 0.45 : scene.air);
  }
  if (!scene.riding) {
    cart.x += 7;
    cart.z += 5;
    cart.y = Math.max(terrain.height(cart.x, cart.z), tide.level - 0.45);
  } else cart.speed = 14;
  camera.yaw = scene.yaw + scene.look[0];
  camera.pitch = scene.look[1];
  camera.zoom = scene.zoom;
  walker.grounded = scene.air === 0;
  return { x: 0, y: scene.drive, holdJump: scene.air > 0 };
}
