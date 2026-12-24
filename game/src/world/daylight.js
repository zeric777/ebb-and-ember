// The clock in the sky: from the hour to where the sun and moon stand and what colour everything is.
import { DAY } from '../config.js';
import { lerp, mix3, normalize, smoothstep } from '../engine/math.js';

/** Colour keys by sun height (sine of its elevation), in linear light. */
const KEYS = [
  { at: -0.3, zenith: [0.012, 0.024, 0.075], horizon: [0.04, 0.075, 0.15], glow: [0.05, 0.07, 0.13], sun: [0.24, 0.33, 0.56], sky: [0.07, 0.105, 0.2], ground: [0.035, 0.045, 0.07] },
  { at: -0.06, zenith: [0.045, 0.075, 0.2], horizon: [0.42, 0.24, 0.27], glow: [0.95, 0.38, 0.18], sun: [0.3, 0.26, 0.4], sky: [0.17, 0.18, 0.31], ground: [0.08, 0.07, 0.09] },
  { at: 0.1, zenith: [0.1, 0.2, 0.45], horizon: [0.86, 0.52, 0.36], glow: [1.5, 0.66, 0.24], sun: [2.7, 1.38, 0.62], sky: [0.34, 0.36, 0.5], ground: [0.2, 0.16, 0.14] },
  { at: 0.32, zenith: [0.1, 0.27, 0.62], horizon: [0.66, 0.7, 0.74], glow: [0.95, 0.68, 0.38], sun: [3.1, 2.35, 1.5], sky: [0.4, 0.5, 0.68], ground: [0.24, 0.22, 0.18] },
  { at: 0.8, zenith: [0.075, 0.27, 0.68], horizon: [0.5, 0.7, 0.87], glow: [0.4, 0.38, 0.3], sun: [3.1, 2.8, 2.25], sky: [0.42, 0.56, 0.78], ground: [0.27, 0.27, 0.22] },
];

export function daylightAt(hour) {
  const turn = ((hour - 6) / 24) * Math.PI * 2;
  const disc = normalize([Math.cos(turn) * 0.92, Math.sin(turn) * 0.86, 0.36 + Math.sin(turn) * 0.16]);
  const moon = normalize([-disc[0] * 0.8, Math.max(0.35, -disc[1]), -0.42]);
  const height = disc[1];
  let i = 0;
  while (i < KEYS.length - 2 && height > KEYS[i + 1].at) i += 1;
  const [a, b] = [KEYS[i], KEYS[i + 1]];
  const t = smoothstep(a.at, b.at, height);
  const night = 1 - smoothstep(-0.12, 0.1, height);
  const key = (name) => mix3(a[name], b[name], t);
  // The light swaps from sun to moon while both are weakest, so shadows never sweep.
  const strength = smoothstep(0, 0.06, Math.abs(height + 0.04));
  return {
    disc, moon, night,
    light: height > -0.04 ? normalize([disc[0], Math.max(disc[1], 0.1), disc[2]]) : moon,
    sun: key('sun').map((v) => v * strength),
    zenith: key('zenith'), horizon: key('horizon'), glow: key('glow'), sky: key('sky'), ground: key('ground'),
    haze: lerp(1 / 2300, 1 / 1900, night),
    exposure: lerp(lerp(0.8, 0.64, smoothstep(0.05, 0.4, height)), 1.3, night),
  };
}

export const advanceHour = (hour, dt) => (hour + (dt / DAY.length) * 24) % 24;
