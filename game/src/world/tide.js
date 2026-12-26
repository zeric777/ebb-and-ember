// The two things that decide which way you can go: the tide, breathing in and out on its own clock,
// and the wind, wandering round the compass.
import { TIDE } from '../config.js';
import { clamp, damp } from '../engine/math.js';

export function createTide(phase = 0.32) {
  const tide = { phase, level: 0, rising: true, rush: 0, cooldown: 0, wind: 0.7, gust: 1, windX: 0, windZ: 0 };

  function levelAt(phase) {
    const wave = Math.sin(phase * Math.PI * 2);
    // Flattened at both ends: a real pause at the ebb, long enough to cross on.
    const flat = Math.sign(wave) * Math.abs(wave) ** 0.62;
    return (TIDE.high + TIDE.low) / 2 + (flat * (TIDE.high - TIDE.low)) / 2;
  }

  function refresh(time) {
    tide.level = levelAt(tide.phase);
    tide.rising = Math.cos(tide.phase * Math.PI * 2) > 0;
    tide.wind = 0.7 + Math.sin(time * 0.011) * 1.5 + Math.sin(time * 0.0043 + 2) * 1.9;
    tide.gust = 0.85 + Math.sin(time * 0.31) * 0.12 + Math.sin(time * 0.077 + 1) * 0.16;
    tide.windX = Math.sin(tide.wind) * tide.gust;
    tide.windZ = Math.cos(tide.wind) * tide.gust;
  }

  return Object.assign(tide, {
    refresh,
    step(dt, time) {
      tide.rush = Math.max(0, tide.rush - dt);
      tide.cooldown = Math.max(0, tide.cooldown - dt);
      tide.speed = damp(tide.speed ?? 1, tide.rush > 0 ? 22 : 1, 1.6, dt);
      tide.phase = (tide.phase + (dt * tide.speed) / TIDE.period) % 1;
      refresh(time);
    },
    /** The Tide Bell: hurry the sea to its other end. */
    ring() {
      if (tide.cooldown > 0) return false;
      const target = tide.level > 0 ? 0.75 : 0.25;
      const turn = (target - tide.phase + 1) % 1;
      tide.rush = clamp((turn * TIDE.period) / 20, 1.5, 13);
      tide.cooldown = TIDE.bellCooldown;
      return true;
    },
    /** 0 at the lowest ebb, 1 at the top of the flood. */
    share: () => (tide.level - TIDE.low) / (TIDE.high - TIDE.low),
    /** Seconds until the sea next turns. */
    untilTurn: () => ((tide.phase < 0.25 ? 0.25 : tide.phase < 0.75 ? 0.75 : 1.25) - tide.phase) * TIDE.period,
    /** Seconds until the sea next climbs over this height, or drops below it if it is over it now. */
    untilPast(height) {
      const over = tide.level > height;
      for (let s = 1; s < TIDE.period; s += 1) if (levelAt(tide.phase + s / TIDE.period) > height !== over) return s;
      return Infinity;
    },
  });
}
