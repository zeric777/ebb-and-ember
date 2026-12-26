// Plays the game with real key presses, in parts that do not depend on each other and can run side by
// side: node tools/play-test.mjs journey | lights | skills | pace   (pace alone, so its timing is fair)
import { close, connect, port, wait } from './browser.mjs';

const part = process.argv[2];
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name, detail); };
const CODES = { KeyW: 'w', KeyA: 'a', KeyD: 'd', KeyE: 'e', KeyM: 'm', KeyT: 't', KeyR: 'r', Space: ' ', ShiftLeft: 'Shift' };

try {
  const send = await connect();
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${port}/` });
  const read = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description);
    return r.result.value;
  };
  const down = (code) => send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: CODES[code] });
  const up = (code) => send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: CODES[code] });
  const tap = async (code) => { await down(code); await wait(70); await up(code); await wait(130); };
  const screen = () => read('document.body.dataset.screen');
  for (let i = 0; i < 80 && (await screen()) !== 'title'; i += 1) await wait(200);
  check('title screen', (await screen()) === 'title');
  await read("document.getElementById('play').click()");
  await wait(500);
  check('play begins', (await screen()) === 'play');

  const visit = (id) => read(`(() => { const { walker, quest, game } = __game; const b = quest.beacon('${id}'); game.riding = false; walker.x = b.footAt[0]; walker.z = b.footAt[2] + 3; walker.y = b.footAt[1]; walker.vx = walker.vz = walker.vy = 0; quest.lit = true; quest.flame = 60; })()`);
  if (part === 'journey') {
  const start = await read('[__game.walker.x, __game.walker.z]');
  await down('KeyW'); await wait(1300); await up('KeyW');
  const moved = await read('[__game.walker.x, __game.walker.z]');
  check('walks', Math.hypot(moved[0] - start[0], moved[1] - start[1]) > 4, `${Math.hypot(moved[0] - start[0], moved[1] - start[1]).toFixed(1)} m`);
  await down('Space'); await wait(160);
  check('jumps', await read('__game.walker.y > __game.terrain.height(__game.walker.x, __game.walker.z) + 0.3'));
  await up('Space'); await wait(800);
  await tap('KeyR');
  await wait(300);
  await read('__game.walker.x = __game.cart.x + 3; __game.walker.z = __game.cart.z; 0');
  await wait(200);
  await tap('KeyE');
  check('boards the cart', await read('__game.game.riding'));

  // Steer along the route exactly as a player would: hold W, tap A or D.
  await read("__game.quest.flame = 95; __game.cart.yaw = 3.14; 0");
  const began = Date.now();
  const setOut = await read('({ x: __game.cart.x, z: __game.cart.z, left: __game.game.route.length })');
  let held = null, stuck = 0, best = 1e9;
  await down('KeyW');
  while (Date.now() - began < 20000) {
    const s = await read(`(() => { const { cart, game, quest } = __game; const p = game.route.points; let k = 0, d = 1e9;
      p.forEach((q, i) => { const e = Math.hypot(q[0] - cart.x, q[1] - cart.z); if (i > 0 && e < d) { d = e; k = i; } });
      const t = p[Math.min(p.length - 1, k + 4)]; const want = Math.atan2(t[0] - cart.x, t[1] - cart.z);
      const b = quest.beacon(quest.goal); const off = Math.atan2(Math.sin(want - cart.yaw), Math.cos(want - cart.yaw));
      return { off, speed: cart.speed, left: Math.hypot(b.footAt[0] - cart.x, b.footAt[2] - cart.z), flame: quest.flame, afloat: cart.afloat }; })()`);
    if (s.left < 40) break;
    const key = s.off > 0.09 ? 'KeyA' : s.off < -0.09 ? 'KeyD' : null;
    if (key !== held) { if (held) await up(held); if (key) await down(key); held = key; }
    if (s.left < best - 1) { best = s.left; stuck = Date.now(); }
    await wait(40);
  }
  if (held) await up(held);
  await up('KeyW');
  const arrival = await read('({ flame: __game.quest.flame, lit: __game.quest.lit, x: __game.cart.x, z: __game.cart.z, left: __game.game.route.length })');
  check('sails along the laid course', setOut.left - arrival.left > 150 && arrival.lit, `${(setOut.left - arrival.left).toFixed(0)} m of ${setOut.left.toFixed(0)} m in ${((Date.now() - began) / 1000).toFixed(0)} s (drive-test covers whole roads)`);

  }

  if (part === 'lights') {
  for (const id of ['mill', 'whale', 'rust', 'bell', 'red', 'skarn']) {
    await visit(id);
    await wait(350);
    await tap('KeyE');
    check(`lights ${id}`, await read(`__game.quest.beacon('${id}').lit`), await read("document.getElementById('toast-title').textContent + ' / ' + document.getElementById('toast-text').textContent"));
  }
  check('six gifts', (await read('__game.quest.gifts.size')) === 6);
  check('saves', await read("JSON.parse(localStorage.getItem('ebb-and-ember.save.v1')).beacons.length === 7"));
  await visit('hearth'); await wait(350); await tap('KeyE');
  check('closes the ring', await read('__game.quest.closed'));
  await wait(7600);
  check('ending shows', (await screen()) === 'ending', await read("document.getElementById('end-stats').textContent"));
  }

  if (part === 'skills') {
  await read("['bell', 'cloak'].forEach((g) => __game.quest.gifts.add(g)); 0");
  const phase = await read('__game.tide.phase');
  await tap('KeyT'); await wait(2500);
  check('tide bell hurries the sea', (await read('(__game.tide.phase - ' + phase + ' + 1) % 1')) > 0.05);
  await read('__game.walker.x = 60; __game.walker.z = -640; __game.walker.y = 190; __game.walker.vy = 0; __game.walker.grounded = false; 0');
  await down('Space'); await wait(1500);
  check('glides', await read('__game.walker.gliding'), `sink ${(await read('__game.walker.vy')).toFixed(1)} m/s`);
  await up('Space');
  await tap('KeyM');
  check('chart opens', (await screen()) === 'chart');
  await tap('KeyM');
  check('chart folds', (await screen()) === 'play');

  // Deep water puts the ember out; a lit waylamp gives it back.
  await read('__game.walker.x = 200; __game.walker.z = -20 + 480 - 700; __game.walker.y = -1; __game.quest.lit = true; __game.quest.flame = 60; 0');
  await wait(1200);
  check('deep water drowns the ember', await read('!__game.quest.lit && __game.walker.swimming'));
  const lamp = await read(`(() => { const { quest, walker } = __game; const i = quest.lamps.findIndex((l) => !l.lit && l.y > 4); const l = quest.lamps[i]; Object.assign(walker, { x: l.x + 2, z: l.z, y: l.y, vx: 0, vz: 0 }); quest.lit = true; quest.flame = 50; quest.oil = 3; return i; })()`);
  await wait(300); await tap('KeyE');
  check('lights a waylamp for one oil', await read(`__game.quest.lamps[${lamp}].lit && __game.quest.oil === 2`));
  await wait(100);
  const shown = await read("['tally-lamps', 'task-route'].map((id) => document.getElementById(id).textContent)");
  check('the panel counts it', shown[0] === `1 / ${await read('__game.quest.lamps.length')}`, shown[0]);
  check('and says how long the road lasts', /^\d+ m, (the road stays dry for \d:\d\d|dry at any tide|\d+ m of it under water: sail it, or wait \d:\d\d)$/.test(shown[1]), shown[1]);
  await read('__game.quest.lit = false; __game.quest.flame = 0; 0');
  await wait(200); await tap('KeyE');
  check('takes the ember back from it', await read('__game.quest.lit && __game.quest.flame > 60'));
  await read('(() => { const { life, walker, terrain, quest, cart } = __game; const f = life.folk[0]; cart.x = f.x + 40; Object.assign(walker, { x: f.x + 1.5, z: f.z, y: terrain.height(f.x + 1.5, f.z), vx: 0, vz: 0 }); quest.oil = 1; })()');
  await wait(300); await tap('KeyE');
  check('a cockler talks and shares oil', await read("__game.quest.oil === 2 && document.getElementById('talk').classList.contains('show')"), await read("document.getElementById('talk-line').textContent"));
  await wait(400);
  check('words, prompt and ember bar keep apart', await read(`(() => { const box = (id) => document.getElementById(id).getBoundingClientRect(); const [talk, prompt, ember] = ['talk', 'prompt', 'ember'].map(box); return prompt.bottom <= talk.top && talk.bottom <= ember.top; })()`));

  }

  if (part === 'pace') {
  const pace = await read(`new Promise((done) => { let n = 0, t0 = performance.now(); const f = () => { n += 1; if (n < 120) requestAnimationFrame(f); else done((performance.now() - t0) / n); }; requestAnimationFrame(f); })`);
  check('frame time', pace < 20, `${pace.toFixed(1)} ms`);
  }
} finally {
  await close();
}
process.exitCode = results.every(Boolean) && results.length > 2 ? 0 : 1;
