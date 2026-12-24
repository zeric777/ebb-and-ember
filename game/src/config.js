// Tuning numbers in one place: distances in metres, times in seconds, y up, the mean sea at y = 0.

export const STEP = 1 / 60;
export const WORLD = { size: 2560, cells: 640, cell: 4, floor: -14 };

export const TIDE = { low: -2.0, high: 1.7, period: 300, bellCooldown: 45 };
export const DAY = { length: 900 };

export const WALK = {
  speed: 5.6, sprint: 9.2, swim: 2.6, acceleration: 9, jump: 7.4, gravity: 19, glideFall: 2.3, glideSpeed: 12,
  steep: 0.95, bootsSteep: 1.7, wade: 0.55, swimDepth: 1.15,
};

export const CART = {
  thrust: 9.5, pedal: 3.2, drag: 0.42, waterDrag: 0.5, sandBonus: 1.3, reverse: 3, steer: 1.5, maxSpeed: 27, steep: 0.62, broadSail: 1.28, mountRange: 5,
};

export const FLAME = { seconds: 95, glassBonus: 12, oilBonus: 1.4, sprint: 1.25, spray: 1.6, lampCost: 8, oil: 3 };
export const REACH = { beacon: 9, lamp: 6, glass: 2.8, keeper: 5 };

export const SAVE_KEY = 'ebb-and-ember.save.v1';
