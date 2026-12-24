// All sound is synthesised: surf and wind from filtered noise, a slow tune that changes key with the
// island you stand on and gains a voice with every beacon, and the small sounds of things done.

const MODES = { meadow: [0, 2, 4, 7, 9], barley: [0, 2, 5, 7, 9], dune: [0, 1, 5, 7, 8], autumn: [0, 3, 5, 7, 10], marsh: [0, 2, 3, 7, 8], mesa: [0, 2, 3, 7, 9], alpine: [0, 2, 4, 6, 9] };
const ROOTS = { meadow: 50, barley: 52, dune: 49, autumn: 47, marsh: 45, mesa: 51, alpine: 54 };
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

export function createSoundscape() {
  let audio = null, master, echo, surf, wind, roll, nextNote = 0, step = 0, muted = false;

  function noiseLoop(type, frequency, q) {
    const length = audio.sampleRate * 3, buffer = audio.createBuffer(1, length, audio.sampleRate), data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.2;
      data[i] = last;
    }
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { filter, gain };
  }

  function start() {
    if (audio) {
      audio.resume();
      return;
    }
    try {
      audio = new AudioContext();
    } catch {
      return;
    }
    master = audio.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(audio.destination);
    echo = audio.createDelay(1);
    echo.delayTime.value = 0.42;
    const feedback = audio.createGain(), damping = audio.createBiquadFilter();
    feedback.gain.value = 0.46;
    damping.frequency.value = 1900;
    echo.connect(damping).connect(feedback).connect(echo);
    damping.connect(master);
    surf = noiseLoop('lowpass', 520, 0.4);
    wind = noiseLoop('bandpass', 640, 1.4);
    roll = noiseLoop('lowpass', 190, 1.1);
    nextNote = audio.currentTime + 1;
  }

  function tone(note, { type = 'sine', at = 0, attack = 0.01, length = 0.6, volume = 0.1, slide = 0, wet = 0.5 } = {}) {
    if (!audio) return;
    const t = audio.currentTime + at, oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hertz(note), t);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(hertz(note + slide), t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
    oscillator.connect(gain);
    gain.connect(master);
    const send = audio.createGain();
    send.gain.value = wet;
    gain.connect(send).connect(echo);
    oscillator.start(t);
    oscillator.stop(t + attack + length + 0.05);
  }

  const chord = (notes, options) => notes.forEach((n, i) => tone(n, { ...options, at: (options.at ?? 0) + i * (options.gap ?? 0) }));

  const sounds = {
    lamp: () => chord([62, 69, 74], { type: 'triangle', length: 1.4, volume: 0.09, gap: 0.09 }),
    beacon: () => {
      chord([38, 50, 57, 62, 66, 69, 74], { type: 'triangle', attack: 0.12, length: 5, volume: 0.075, gap: 0.16 });
      tone(26, { attack: 0.3, length: 4, volume: 0.2 });
    },
    refill: () => chord([57, 64], { type: 'triangle', length: 0.7, volume: 0.07, gap: 0.07 }),
    glass: () => chord([81, 85, 88, 93], { length: 1.3, volume: 0.05, gap: 0.06, wet: 0.9 }),
    out: () => tone(52, { type: 'triangle', length: 1.1, volume: 0.12, slide: -14 }),
    guttering: () => chord([58, 57], { type: 'triangle', length: 0.5, volume: 0.07, gap: 0.22 }),
    bell: () => [45, 52, 57.2, 64.4, 69].forEach((n, i) => tone(n, { attack: 0.004, length: 6 - i, volume: 0.14 / (i + 1), wet: 0.8 })),
    shore: () => chord([57, 62, 64], { length: 1.8, volume: 0.045, gap: 0.22 }),
    step: () => tone(33 + Math.random() * 4, { type: 'triangle', length: 0.07, volume: 0.045, slide: -9, wet: 0 }),
    jump: () => tone(50, { length: 0.16, volume: 0.05, slide: 7, wet: 0.1 }),
    thud: () => tone(30, { type: 'triangle', length: 0.2, volume: 0.2, slide: -8, wet: 0.1 }),
    board: () => chord([45, 52], { type: 'triangle', length: 0.25, volume: 0.08, gap: 0.08 }),
    page: () => tone(76, { type: 'triangle', length: 0.09, volume: 0.03, slide: -5, wet: 0.1 }),
    whistle: () => { tone(86, { length: 0.22, volume: 0.05, slide: 5 }); tone(91, { at: 0.26, length: 0.35, volume: 0.05, slide: -4 }); },
  };

  return {
    start,
    play: (name) => audio && sounds[name]?.(),
    toggleMute() {
      muted = !muted;
      if (audio) master.gain.setTargetAtTime(muted ? 0 : 0.7, audio.currentTime, 0.1);
      return muted;
    },
    step({ biome, nearSea, height, gust, speed, riding, afloat, night, lights }) {
      if (!audio || audio.state !== 'running') return;
      const now = audio.currentTime;
      surf.gain.gain.setTargetAtTime((0.05 + nearSea * 0.4) * (0.75 + Math.sin(now * 0.55) * 0.25), now, 0.4);
      wind.gain.gain.setTargetAtTime(0.03 + gust * 0.05 + Math.min(0.16, height / 700) + Math.abs(speed) * 0.006, now, 0.4);
      wind.filter.frequency.setTargetAtTime(420 + gust * 260 + Math.abs(speed) * 20, now, 0.5);
      roll.gain.gain.setTargetAtTime(riding ? Math.min(0.5, Math.abs(speed) * (afloat ? 0.012 : 0.024)) : 0, now, 0.15);
      if (now < nextNote) return;
      const scale = MODES[biome] ?? MODES.meadow, root = ROOTS[biome] ?? 50;
      if (step % 16 === 0) {
        const degree = [0, 3, 1, 4][(step / 16) % 4];
        [0, 2, 4].forEach((k) => tone(root + scale[(degree + k) % 5] + (degree + k > 4 ? 12 : 0), { attack: 2.2, length: 5.5, volume: 0.024, type: 'triangle', wet: 0.7 }));
        tone(root - 12 + scale[degree % 5], { attack: 1.2, length: 6, volume: 0.06, wet: 0.2 });
      }
      if (Math.random() < 0.3 + lights * 0.055) tone(root + 12 + scale[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0), { attack: 0.008, length: night ? 2 : 1.2, volume: 0.036, wet: 0.85 });
      step += 1;
      nextNote = now + (night ? 0.5 : 0.4);
    },
  };
}
