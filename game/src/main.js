// Boot and the loop. The world is built once; after that the simulation advances in fixed 1/60 s
// steps and one frame is composed from its state: figures, lamps, beams, motes, then the overlay.
import { CART, REACH, STEP } from './config.js';
// The journey: who travels and in what, the task, the tide, the roads it opens, the chart, who lives there.
import { createWalker } from './play/walker.js';
import { createSailCart } from './play/sail-cart.js';
import { createQuest, questFixtures } from './play/quest.js';
import { createTide } from './world/tide.js';
import { createRouteFinder, FORD } from './world/route.js';
import { createChart } from './ui/chart.js';
import { createShoreLife } from './play/shore-life.js';
import { createHud } from './ui/hud.js';
// The archipelago itself.
import { BEACONS, CART_START, LANDMARK_SCALE, START } from './world/atlas.js';
import { LANDMARK_MODELS, LANDMARK_WALLS } from './world/landmarks.js';
import { createTerrain } from './world/terrain.js';
import { advanceHour, daylightAt } from './world/daylight.js';
import { createWalls } from './world/collision.js';
import { scatterShore, SHORE_MODELS } from './world/shore.js';
// How it is steered, seen and heard.
import { createFollowCamera } from './play/follow-camera.js';
import { createInput } from './play/input.js';
import { createFigures, poseKeeper } from './play/models.js';
import { createEffects } from './play/effects.js';
import { PROP_MODELS, scatterProps } from './world/props.js';
import { createClouds } from './world/clouds.js';
import { createRenderer } from './engine/renderer.js';
import { createSoundscape } from './audio/soundscape.js';
import { SCENES, stageScene } from './shots.js';
import { buildMesh, rgb } from './engine/mesh-builder.js';
import { clamp, multiply, pose, smoothstep } from './engine/math.js';

const $ = (id) => document.getElementById(id);
const linear = (hex, k = 1) => rgb(hex).map((v) => v ** 2.2 * k);
const GLASS_MODEL = buildMesh((m) => m.lit(0.9, () => m.lathe(0, 0, [[-0.45, 0], [0, 0.26, '#8ff0e0'], [0.62, 0]], 5, '#d9fff6')));
const MARKER_HIDE = 60;

function boot() {
  const terrain = createTerrain();
  const quest = createQuest(terrain);
  const props = scatterProps(terrain);
  const shore = scatterShore(terrain);
  const life = createShoreLife(terrain);
  const clouds = createClouds();
  const canvas = $('world');
  const renderer = createRenderer(canvas, terrain, { ...PROP_MODELS, ...SHORE_MODELS }, [...props.items, ...shore.items, ...questFixtures(quest, pose)]);
  const walls = createWalls([
    ...props.walls,
    ...shore.walls,
    ...quest.lamps.map((l) => [l.x, l.z, 0.7]),
    ...quest.beacons.map((b) => [b.footAt[0], b.footAt[2], 1.4]),
    ...BEACONS.flatMap((b) => LANDMARK_WALLS[b.id].map(([x, z, r]) => [b.x + x * LANDMARK_SCALE, b.z + z * LANDMARK_SCALE, r * LANDMARK_SCALE])),
  ]);
  const landmarks = BEACONS.map((b) => ({ beacon: quest.beacon(b.id), ...LANDMARK_MODELS[b.id]() }));
  const finder = createRouteFinder(terrain);
  const chart = createChart(terrain, quest);
  const hud = createHud(quest, chart);
  const input = createInput(canvas);
  const sound = createSoundscape();
  const effects = createEffects();
  const figures = createFigures();
  const tide = createTide();
  const walker = createWalker(START);
  const cart = createSailCart(CART_START);
  const camera = createFollowCamera(START.yaw);
  const clock = { time: 40, hour: 8.2 };
  const game = { screen: 'loading', riding: false, route: null, routeAge: 99, offer: null, lantern: [0, 0, 0], footfall: 0, slow: 0, quality: 1, marker: null };
  const world = { terrain, walls, tide, gifts: quest.gifts, sea: 0, time: 0 };
  tide.refresh(clock.time);
  life.settle(tide);
  walker.y = terrain.height(walker.x, walker.z);
  cart.y = terrain.height(cart.x, cart.z);

  const rider = () => (game.riding
    ? { x: cart.x, y: cart.y, z: cart.z, yaw: cart.yaw, speed: cart.speed, riding: true, gliding: false }
    : { x: walker.x, y: walker.y, z: walker.z, yaw: walker.yaw, speed: walker.speed, riding: false, gliding: walker.gliding });

  function show(screen) {
    game.screen = screen;
    hud.screen(screen);
    input.clear();
    input.release();
    if (screen !== 'play') document.exitPointerLock?.();
  }

  // ---- acting on the world ----

  function board() {
    game.riding = true;
    cart.speed = 0;
    sound.play('board');
  }

  function leave() {
    game.riding = false;
    walker.x = cart.x + Math.cos(cart.yaw) * 2.3;
    walker.z = cart.z - Math.sin(cart.yaw) * 2.3;
    walker.y = Math.max(terrain.height(walker.x, walker.z), cart.y);
    walker.vx = walker.vz = walker.vy = 0;
    walker.yaw = cart.yaw;
    cart.speed = 0;
    sound.play('board');
  }

  function whistle() {
    if (game.riding) return;
    sound.play('whistle');
    // The Sandpiper rolls up behind you, on the first level, open spot it finds.
    for (let i = 0; i < 24; i += 1) {
      const a = camera.yaw + Math.PI + (i % 2 ? 1 : -1) * i * 0.27, d = 6 + (i % 3) * 2;
      const spot = { x: walker.x + Math.sin(a) * d, z: walker.z + Math.cos(a) * d };
      if (terrain.normal(spot.x, spot.z)[1] < 0.9 || walls.resolve({ ...spot }, 2)) continue;
      Object.assign(cart, spot, { speed: 0, vy: 0, yaw: camera.yaw, y: Math.max(terrain.height(spot.x, spot.z), tide.level - 0.4) });
      effects.burst([cart.x, cart.y + 1, cart.z], 14, [0.5, 0.45, 0.35], 3);
      return;
    }
    hud.toast('No room here', 'Whistle again on open ground');
  }

  function handleEvents() {
    for (const e of quest.events.splice(0)) {
      sound.play(e.type === 'closed' ? 'beacon' : e.type);
      if (e.type === 'beacon') {
        effects.burst(e.beacon.footAt.map((v, i) => v + (i === 1 ? 2 : 0)), 90, [2.6, 1.3, 0.4], 8);
        hud.toast(`${e.beacon.name} burns`, `${e.beacon.giftName}. ${e.beacon.giftText}`, 7);
        hud.talk(e.beacon.keeper, e.beacon.line, 11);
        hud.announce(`${e.beacon.name} is lit. ${quest.beaconCount()} of 7.`);
        camera.shake = 1;
        game.routeAge = 99;
      } else if (e.type === 'talk') hud.talk(e.beacon.keeper, e.beacon.line);
      else if (e.type === 'lamp' || e.type === 'refill') effects.burst(e.at, e.type === 'lamp' ? 30 : 14, [2.6, 1.3, 0.4], 3);
      else if (e.type === 'glass') {
        effects.burst(e.at, 34, [0.5, 2, 1.8], 4);
        hud.toast(`Tide glass ${e.count} of ${e.total}`, e.grew ? 'Your ember will burn longer now' : '', 3);
      } else if (e.type === 'out') hud.toast('The ember is out', e.drowned ? 'Deep water drowned it. Any lit lamp will give you another' : 'Any lit lamp will give you another');
      else if (e.type === 'guttering') hud.toast('The ember gutters', 'Reach a lit lamp, or light one', 3);
      else if (e.type === 'shore') hud.toast(e.name, '', 3.2);
      else if (e.type === 'closed') {
        hud.ending();
        window.setTimeout(() => show('ending'), 7000);
      }
    }
  }

  function actions() {
    if (input.pressed('pause')) return show('pause');
    if (input.pressed('chart')) return openChart();
    if (input.pressed('mute')) hud.toast(sound.toggleMute() ? 'Sound off' : 'Sound on', '', 1.5);
    const at = rider();
    game.offer = quest.offer(at.x, at.z) ?? (game.riding ? null : life.offer(at.x, at.z));
    const byCart = !game.riding && Math.hypot(cart.x - walker.x, cart.z - walker.z) < CART.mountRange;
    if (input.pressed('use')) {
      if (game.offer?.type === 'chat') {
        const said = life.chat(game.offer.folk, tide, quest);
        hud.talk(said.name, said.line);
        sound.play(said.gift ? 'refill' : 'talk');
      } else if (game.offer && game.offer.type !== 'none') quest.act(game.offer, clock.time);
      else if (game.riding) leave();
      else if (byCart) board();
    }
    if (input.pressed('whistle')) whistle();
    if (input.pressed('bell') && quest.gifts.has('bell')) {
      if (tide.ring()) {
        sound.play('bell');
        hud.toast('The bell carries', tide.level > 0 ? 'The sea is going out' : 'The sea is coming in');
      } else hud.toast('The bell is still humming', `Ring again in ${Math.ceil(tide.cooldown)} s`, 2);
    }
    game.prompt = game.offer ? { key: game.offer.type === 'none' ? null : 'E', text: game.offer.text } : byCart ? { key: 'E', text: 'Board the Sandpiper' } : game.riding && Math.abs(cart.speed) < 1.5 ? { key: 'E', text: 'Step down' } : null;
  }

  // ---- one fixed step ----

  function simulate(dt, control, frozen = false) {
    clock.time += dt;
    clock.hour = advanceHour(clock.hour, dt);
    tide.step(dt, clock.time);
    world.sea = tide.level;
    world.time = clock.time;
    life.step(dt, tide, rider(), clock.time);
    clouds.step(dt, tide);
    if (!frozen) {
      if (game.riding) {
        cart.step(dt, { throttle: control.y, steer: control.x }, world);
        walker.x = cart.x;
        walker.y = cart.y;
        walker.z = cart.z;
        walker.speed = 0;
        if (cart.bumped > 5) {
          sound.play('thud');
          camera.shake = Math.min(1, cart.bumped / 16);
        }
        wake(dt);
      } else {
        const before = walker.vy;
        walker.step(dt, control, world);
        if (control.jump && walker.vy > before + 3) sound.play('jump');
        cart.step(dt, { throttle: 0, steer: 0 }, world);
        footsteps(dt);
      }
      const pace = game.riding ? cart.speed : walker.speed;
      quest.burn(dt, { speed: pace, sprinting: !game.riding && walker.speed > 7, spray: game.riding && cart.afloat && Math.abs(cart.speed) > 9, swimming: !game.riding && walker.swimming });
      quest.notice(walker.x, walker.y, walker.z);
    }
    if (quest.lit && effects.random() < dt * 14) effects.ember(game.lantern, 1);
    for (const l of quest.lamps) if (l.lit && effects.random() < dt * 3 && Math.hypot(l.x - walker.x, l.z - walker.z) < 80) effects.ember(l.light, 1.4);
    for (const b of quest.beacons) {
      if (Math.hypot(b.x - walker.x, b.z - walker.z) > 130 || !b.lit) continue;
      if (effects.random() < dt * 26) effects.ember([b.footAt[0], b.footAt[1] + 2.3, b.footAt[2]], 2.6);
    }
    effects.step(dt);
    game.routeAge += dt;
    if (game.routeAge > 2) {
      game.routeAge = 0;
      game.route = finder.find(walker.x, walker.z, quest.goal, tide.level);
    }
    if (quest.pins.length > 0 && Math.hypot(quest.pins[0][0] - walker.x, quest.pins[0][1] - walker.z) < 14) quest.pins.shift();
  }

  function footsteps() {
    if (!walker.grounded || walker.speed < 1) return;
    const stride = Math.floor((walker.stride * 1.55) / Math.PI);
    if (stride === game.footfall) return;
    game.footfall = stride;
    sound.play('step');
    if (walker.wading > 0.05) for (let i = 0; i < 5; i += 1) effects.spray(walker.x, tide.level, walker.z, walker.vx * 0.4, walker.vz * 0.4, 0.5);
    else if (walker.speed > 7) effects.dust(walker.x, walker.y, walker.z, [0.6, 0.52, 0.38], 0.7);
  }

  function wake(dt) {
    const pace = Math.abs(cart.speed);
    if (pace < 2 || cart.airborne) return;
    const s = Math.sin(cart.yaw), c = Math.cos(cart.yaw);
    const wet = cart.afloat || terrain.height(cart.x, cart.z) < tide.level + 0.35;
    if (effects.random() > dt * pace * 7) return;
    for (const side of [-1, 1]) {
      const x = cart.x + c * side * 1.5 - s * 1.5, z = cart.z - s * side * 1.5 - c * 1.5;
      if (wet) {
        const level = Math.max(tide.level, terrain.height(x, z));
        effects.spray(x, level, z, c * side * 2 + s * pace * 0.3, -s * side * 2 + c * pace * 0.3, clamp(pace / 16, 0.3, 1.3));
        if (cart.afloat) effects.foam(x, tide.level, z);
      } else effects.dust(x, cart.y, z, cart.onSand ? [0.8, 0.7, 0.5] : [0.55, 0.5, 0.36], clamp(pace / 14, 0.3, 1.2));
    }
  }

  // ---- composing a frame ----

  function compose(dt) {
    const daylight = daylightAt(clock.hour);
    const solids = [], glows = [], beams = [], lamps = [];
    const time = clock.time, night = daylight.night;
    const eye = camera.eye;

    for (const mark of landmarks) {
      const b = mark.beacon;
      const base = pose(b.x, b.ground, b.z, 0, 0, 0, LANDMARK_SCALE);
      solids.push({ builder: mark.still, matrix: base, radius: 140 });
      for (const part of mark.moving) {
        solids.push({ builder: part.builder, matrix: multiply(base, part.place(time, tide, b.lit)), radius: 45 });
      }
      const [fx, fy, fz] = b.footAt, color = linear(b.color);
      if (Math.hypot(fx - eye[0], fz - eye[2]) < 260) poseKeeper(solids, b.id, ...b.keeperAt, Math.atan2(walker.x - b.keeperAt[0], walker.z - b.keeperAt[2]), time);
      if (!b.lit) continue;
      const born = quest.staged ? 1 : smoothstep(0, 3.5, time - b.bornAt);
      const flicker = 1 + Math.sin(time * 9 + b.x) * 0.06;
      const far = Math.hypot(b.light[0] - eye[0], b.light[2] - eye[2]);
      glows.push([...b.light, ...color.map((v) => v * (3 + night * 4)), born, (17 + night * 12) * flicker * (1 + far / 1500), 0]);
      glows.push([...b.light, 4, 3.4, 2.4, born, 5.4 * flicker, 0]);
      glows.push([fx, fy + 2.6, fz, 3.4, 1.5, 0.45, 1, 3.6 * flicker, 0], [fx, fy + 2.5, fz, 1.2, 0.5, 0.15, 0.7, 11, 0]);
      lamps.push([fx, fy + 3, fz, 1.3 + night * 4], [...b.light, 7 + night * 9]);
      for (const turn of [0, Math.PI]) {
        const strength = (0.035 + night * 0.34) * born;
        const yaw = quest.closed ? Math.atan2(-b.light[0], 590 - b.light[2]) : time * 0.22 + b.x + turn;
        const rise = quest.closed ? -Math.atan2(330 - b.light[1], Math.max(60, Math.hypot(b.light[0], 590 - b.light[2]))) : -0.03;
        const length = quest.closed ? Math.hypot(b.light[0], 330 - b.light[1], 590 - b.light[2]) * 1.5 : 620;
        // Turning beams fan out over the sea; closing the ring draws each one tight towards the others.
        const reach = Math.max(420, length), girth = reach * (quest.closed ? 0.4 : 1);
        beams.push({ matrix: pose(...b.light, yaw, rise, 0, girth, girth, reach), color, strength: strength * (quest.closed ? 1.9 : 1) });
      }
    }

    for (const l of quest.lamps) {
      if (!l.lit) continue;
      const far = Math.hypot(l.light[0] - eye[0], l.light[2] - eye[2]), flicker = 1 + Math.sin(time * 11 + l.x) * 0.08;
      glows.push([...l.light, 3.2, 1.45, 0.42, 1, (2.4 + night * 1.4) * flicker * (1 + far / 420), 0], [...l.light, 1.1, 0.45, 0.12, 0.5 + night * 0.4, 9 + night * 5, 0]);
      if (far < 260) lamps.push([...l.light, (0.8 + night * 2.8) * flicker]);
    }

    for (const g of quest.glass) {
      const d = Math.hypot(g.x - eye[0], g.z - eye[2]);
      if (g.taken || d > 620) continue;
      if (d < 220) {
        solids.push({ builder: GLASS_MODEL, matrix: pose(g.x, g.y + Math.sin(time * 1.8 + g.x) * 0.14, g.z, time * 0.9) });
        glows.push([g.x, g.y, g.z, 0.35, 1.5, 1.3, 0.55, 2.8, 0]);
      }
      // Gulls wheel over every piece nobody has found: the sky tells you where to look.
      for (let i = 0; i < 3; i += 1) {
        const a = time * 0.42 + i * 2.1 + g.x, r = 8 + i * 2.6;
        figures.poseGull(solids, g.x + Math.sin(a) * r, Math.max(g.y, tide.level) + 17 + i * 2.4 + Math.sin(time * 0.7 + i) * 1.2, g.z + Math.cos(a) * r, a + Math.PI / 2, time + i * 1.7, -0.4);
      }
    }

    life.collect(solids, eye, time);
    clouds.collect(solids);

    // The laid course: motes strung along the next stretch of road.
    if (game.route && !quest.closed) {
      let gap = 0, reach = 0;
      const points = game.route.points;
      for (let i = 1; i < points.length && reach < 2600; i += 1) {
        const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        gap += d;
        reach += d;
        if (gap < Math.max(7.5, reach * 0.024)) continue;
        gap = 0;
        const y = Math.max(terrain.height(...points[i]), tide.level) + 0.9 + Math.sin(time * 2 - reach * 0.12) * 0.22;
        const fade = smoothstep(5, 16, reach) * (1 - (reach / 2700) ** 2), far = Math.hypot(points[i][0] - eye[0], y - eye[1], points[i][1] - eye[2]);
        glows.push([points[i][0], y, points[i][1], 2.6, 1.5, 0.4, fade, 1.2 + far * 0.0105, 0]);
      }
    }
    for (const [x, z] of quest.pins) for (let i = 0; i < 9; i += 1) glows.push([x, Math.max(terrain.height(x, z), tide.level) + 1 + i * 2.4, z, 2.6, 0.5, 0.35, 0.8 - i * 0.07, 1.9, 0]);

    const hull = figures.poseCart(solids, cart, tide, time);
    game.lantern = figures.poseWick(solids, walker, { time, dt: Math.max(dt, 0.001), seat: game.riding ? hull.root : null, tide, lit: quest.lit, gliding: walker.gliding });
    if (quest.lit) {
      const life = 0.45 + 0.55 * clamp(quest.flame / 30, 0, 1), flicker = life * (1 + Math.sin(time * 13) * 0.07 + Math.sin(time * 7.3) * 0.06);
      glows.push([...game.lantern, 3, 1.4, 0.42, 0.6 + night * 0.4, 0.95 * flicker, 0], [...game.lantern, 1, 0.42, 0.12, 0.2 + night * 0.4, 4.2 * flicker, 0]);
      lamps.push([...game.lantern, (0.2 + night * 1.5) * flicker]);
    }
    if (night > 0.2) glows.push([...hull.lamp, 2.4, 1.2, 0.4, night, 1.4, 0]);
    effects.collect(glows, 0.22 + (daylight.sky[1] + daylight.sun[1] * 0.4) * 0.75);

    const focus = [walker.x, walker.y + 1, walker.z];
    const matrix = renderer.render({
      time, daylight, tide, solids, glows, beams, lamps, focus, quality: game.quality, camera,
    });
    placeMarker(matrix);
  }

  function placeMarker(m) {
    const b = quest.beacon(quest.goal), [x, y, z] = [b.light[0], b.light[1] + 12, b.light[2]];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const distance = Math.hypot(b.x - walker.x, b.z - walker.z);
    game.marker = null;
    if (w <= 0 || distance < MARKER_HIDE || quest.closed) return;
    const u = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, v = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    if (Math.abs(u) > 0.94) return;
    game.marker = { x: (u * 0.5 + 0.5) * window.innerWidth, y: clamp((0.5 - v * 0.5) * window.innerHeight, 128, window.innerHeight - 260), distance };
  }

  function overlayInfo() {
    const at = rider(), brink = (game.route?.lowest ?? 99) + FORD;
    return {
      roadOpen: tide.level <= brink, roadTurns: tide.untilPast(brink),
      time: clock.time, x: at.x, z: at.z, yaw: at.yaw, look: camera.yaw, speed: at.speed, riding: game.riding, draw: cart.draw, cart, route: game.route, marker: game.marker, prompt: game.prompt,
      wind: tide.wind, tideShare: tide.share(), rising: tide.rising, untilTurn: tide.untilTurn(), miniZoom: game.riding ? 0.8 : 1.15,
    };
  }

  // ---- screens ----

  function openChart() {
    chart.repaint(tide.level);
    sound.play('page');
    show('chart');
  }

  function begin(saved) {
    sound.start();
    if (saved?.where) {
      Object.assign(walker, { x: saved.where[0], z: saved.where[1], y: terrain.height(saved.where[0], saved.where[1]) });
      Object.assign(cart, { x: saved.where[2], z: saved.where[3], y: Math.max(terrain.height(saved.where[2], saved.where[3]), tide.level - 0.4) });
      clock.hour = saved.where[4];
    }
    camera.yaw = START.yaw;
    camera.pitch = 0.12;
    camera.jumpTo(rider());
    show('play');
    input.grab();
    if (!saved) hud.talk('Old Marrow', BEACONS[0].line, 12);
  }

  $('play').addEventListener('click', () => begin(null));
  $('continue').addEventListener('click', () => begin(quest.load()));
  $('resume').addEventListener('click', () => { show('play'); input.grab(); });
  $('wander').addEventListener('click', () => { show('play'); input.grab(); });
  $('restart').addEventListener('click', () => {
    quest.staged = true;
    try {
      window.localStorage.removeItem('ebb-and-ember.save.v1');
    } catch {
      // Nothing was stored, so there is nothing to clear.
    }
    window.location.reload();
  });
  $('chart-close').addEventListener('click', () => { show('play'); input.grab(); });
  hud.rows.forEach((row) => row.addEventListener('click', () => {
    quest.goal = row.dataset.beacon;
    game.route = finder.find(walker.x, walker.z, quest.goal, tide.level);
    sound.play('page');
  }));
  hud.chartCanvas.addEventListener('click', (event) => {
    const box = hud.chartCanvas.getBoundingClientRect();
    const [x, z] = chart.pick((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    const beacon = quest.beacons.find((b) => Math.hypot(b.x - x, b.z - z) < 50);
    if (beacon) {
      quest.goal = beacon.id;
      game.route = finder.find(walker.x, walker.z, quest.goal, tide.level);
    } else if (quest.pins.length < 6) quest.pins.push([x, z]);
    sound.play('page');
  });
  hud.chartCanvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    quest.pins.pop();
  });
  canvas.addEventListener('pointerdown', () => {
    if (game.screen === 'play' && document.pointerLockElement !== canvas) input.grab();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === 'play') show('pause');
  });

  // ---- the loop ----

  let accumulator = 0, last = performance.now(), saveAge = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    // If the machine cannot keep up for a while, draw fewer pixels rather than fewer frames.
    game.slow = clamp(game.slow + (dt > 0.024 ? dt : -dt * 0.5), 0, 4);
    if (game.slow >= 4 && game.quality > 0.5) {
      game.quality -= 0.15;
      game.slow = 0;
    }
    if (game.screen === 'title') {
      simulate(dt, null, true);
      camera.yaw = 2.62 + Math.sin(clock.time * 0.03) * 0.25;
      camera.eye = [70 - Math.sin(clock.time * 0.03) * 20, 34, 690];
      camera.target = [camera.eye[0] + Math.sin(camera.yaw) * 10, 33.6, camera.eye[2] + Math.cos(camera.yaw) * 10];
      compose(dt);
      return;
    }
    if (game.screen === 'chart') {
      if (input.pressed('chart') || input.pressed('pause')) { show('play'); input.grab(); }
      hud.updateChart({ ...overlayInfo(), time: now / 1000 });
      return;
    }
    if (game.screen === 'pause') {
      if (input.pressed('pause')) { show('play'); input.grab(); }
      return;
    }
    const playing = game.screen === 'play';
    if (playing) actions();
    accumulator += dt;
    // On a fast screen some frames hold no step: leave the press waiting for one that does.
    let jump = accumulator >= STEP && input.pressed('jump');
    while (accumulator >= STEP) {
      simulate(STEP, playing ? { x: input.axisX(), y: input.axisY(), yaw: camera.yaw, sprint: input.held.sprint, jump, holdJump: input.held.jump } : { x: 0, y: 0, yaw: camera.yaw });
      jump = false;
      accumulator -= STEP;
    }
    handleEvents();
    camera.step(dt, rider(), input.takeMouse(), terrain, tide.level);
    compose(dt);
    chart.step(tide.level);
    hud.update(overlayInfo(), dt);
    const height = terrain.height(walker.x, walker.z);
    sound.step({ biome: terrain.island(walker.x, walker.z).biome, nearSea: 1 - smoothstep(2, 26, height), height, gust: tide.gust, speed: rider().speed, riding: game.riding, afloat: cart.afloat, night: daylightAt(clock.hour).night > 0.5, lights: quest.beaconCount() });
    saveAge += dt;
    if (saveAge > 10) {
      saveAge = 0;
      if (height > tide.level) quest.save([walker.x, walker.z, cart.x, cart.z, clock.hour]);
    }
  }

  function runShot(name) {
    const params = new URLSearchParams(window.location.search);
    const scene = { ...SCENES[name] };
    for (const [k, v] of params) if (k in scene && typeof scene[k] === 'number') scene[k] = Number(v);
    if (params.has('look')) scene.look = params.get('look').split(',').map(Number);
    const control = { ...stageScene(scene, { quest, walker, cart, camera, clock, tide, terrain }), yaw: scene.yaw };
    game.riding = scene.riding;
    life.settle(tide);
    camera.jumpTo(rider());
    camera.distance = scene.riding ? 13 : 7;
    camera.lift = scene.riding ? 3 : 1.95;
    const still = { dx: 0, dy: 0, wheel: 0 };
    for (let t = 0; t < scene.seconds; t += STEP) {
      simulate(STEP, control);
      camera.idle = 0;
      camera.step(STEP, rider(), still, terrain, tide.level);
      figures.poseWick([], walker, { time: clock.time, dt: STEP, seat: null, tide, lit: true, gliding: walker.gliding });
    }
    quest.events.length = 0;
    if (scene.kindle) {
      // Light the beacon he stands at, as the E key would, and hold the moment just after.
      quest.act(quest.offer(walker.x, walker.z), clock.time);
      handleEvents();
      for (let t = 0; t < 0.45; t += STEP) simulate(STEP, { x: 0, y: 0, yaw: scene.yaw });
      camera.shake = 0;
      camera.place(terrain, tide.level);
    }
    game.route = finder.find(walker.x, walker.z, quest.goal, tide.level);
    chart.repaint(tide.level);
    show(scene.screen ?? 'play');
    let painted = 0;
    const paint = () => {
      compose(0.001);
      hud.update(overlayInfo(), 0);
      if (game.screen === 'chart') hud.updateChart(overlayInfo());
      painted += 1;
      if (painted < 4) requestAnimationFrame(paint);
      else window.setTimeout(() => { window.__shotReady = true; }, 600);
    };
    requestAnimationFrame(paint);
  }

  const shot = new URLSearchParams(window.location.search).get('shot');
  window.__game = { quest, walker, cart, camera, clock, tide, terrain, game, life, simulate, REACH };
  if (shot && SCENES[shot]) return runShot(shot);
  chart.repaint(tide.level);
  try {
    $('continue').hidden = !window.localStorage.getItem('ebb-and-ember.save.v1');
  } catch {
    $('continue').hidden = true;
  }
  show('title');
  requestAnimationFrame(frame);
}

// Let the loading words paint before the islands are raised.
requestAnimationFrame(() => window.setTimeout(() => {
  try {
    boot();
  } catch (error) {
    console.error(error);
    $('loading-text').textContent = error.message;
    document.body.dataset.screen = 'loading';
  }
}, 30));
