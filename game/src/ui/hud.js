// What is written over the world: the task and its route, compass, minimap, ember, tide and wind,
// prompts, messages, and the title, chart, pause and ending screens. It reads the game, never changes it.
import { clamp, wrapAngle } from '../engine/math.js';

const $ = (id) => document.getElementById(id);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createHud(quest, chart) {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const mini = $('minimap'), compass = $('compass'), dial = $('dial'), full = $('chart-canvas');
  mini.width = mini.height = 210 * density;
  compass.width = 560 * density;
  compass.height = 54 * density;
  dial.width = dial.height = 132 * density;

  const pips = quest.beacons.map((b) => {
    const pip = document.createElement('i');
    pip.title = b.name;
    pip.style.setProperty('--lamp', b.color);
    $('ring').append(pip);
    return pip;
  });
  const rows = quest.beacons.map((b) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.style.setProperty('--lamp', b.color);
    row.innerHTML = '<i></i><span><b></b><small></small></span>';
    row.querySelector('b').textContent = b.name;
    row.dataset.beacon = b.id;
    $('chart-list').append(row);
    return row;
  });

  let toastTimer = 0, talkTimer = 0;

  function drawCompass(info) {
    const g = compass.getContext('2d'), w = compass.width, h = compass.height, k = density;
    g.clearRect(0, 0, w, h);
    const span = 1.95;
    // Heading 0 is north (-z); turning right raises it.
    const heading = Math.PI - info.look;
    const place = (bearing) => (wrapAngle(bearing - heading) / span) * w + w / 2;
    g.textAlign = 'center';
    const edge = (x) => clamp(Math.min(x, w - x) / (70 * k), 0, 1);
    for (let i = 0; i < 48; i += 1) {
      const x = place((i / 48) * Math.PI * 2);
      if (x < 0 || x > w) continue;
      g.globalAlpha = edge(x);
      const major = i % 6 === 0;
      if (major) {
        g.font = `700 ${(i % 12 === 0 ? 19 : 13) * k}px "Iowan Old Style", Palatino, Georgia, serif`;
        g.fillStyle = i === 0 ? '#ff8f73' : '#fff6e0';
        g.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i / 6], x, 21 * k);
      } else {
        g.fillStyle = 'rgba(255,246,224,0.6)';
        g.fillRect(x - 0.75 * k, 9 * k, 1.5 * k, 8 * k);
      }
    }
    for (const b of quest.beacons) {
      const x = place(Math.atan2(b.x - info.x, -(b.z - info.z)));
      if (x < 0 || x > w) continue;
      const goal = b.id === quest.goal;
      g.globalAlpha = edge(x) * (goal || b.lit ? 1 : 0.7);
      g.beginPath();
      g.arc(x, 38 * k, (goal ? 8 : 5.5) * k, 0, 7);
      g.fillStyle = b.lit ? b.color : '#26303a';
      g.fill();
      g.lineWidth = 2 * k;
      g.strokeStyle = goal ? '#ffe49a' : '#fff6e0';
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ffcf5e';
    g.beginPath();
    g.moveTo(w / 2 - 5 * k, 0);
    g.lineTo(w / 2 + 5 * k, 0);
    g.lineTo(w / 2, 7 * k);
    g.fill();
  }

  function drawDial(info) {
    const g = dial.getContext('2d'), w = dial.width, c = w / 2, k = density, r = c - 7 * k;
    g.clearRect(0, 0, w, w);
    g.save();
    g.beginPath();
    g.arc(c, c, r, 0, 7);
    g.fillStyle = 'rgba(18,34,46,0.72)';
    g.fill();
    g.clip();
    const level = c + r * 0.72 - info.tideShare * r * 1.25;
    g.beginPath();
    g.moveTo(0, w);
    for (let x = 0; x <= w; x += 4) g.lineTo(x, level + Math.sin(x / (12 * k) + info.time * 1.6) * 2.4 * k);
    g.lineTo(w, w);
    g.fillStyle = 'rgba(58,166,172,0.92)';
    g.fill();
    // The sandbank mark: water below this line leaves the causeways dry.
    g.fillStyle = 'rgba(240,214,152,0.95)';
    g.fillRect(c - r * 0.5, c + r * 0.72 - 0.42 * r * 1.25, r, 2.5 * k);
    g.restore();
    g.lineWidth = 3 * k;
    g.strokeStyle = 'rgba(255,246,224,0.9)';
    g.beginPath();
    g.arc(c, c, r, 0, 7);
    g.stroke();
    g.save();
    g.translate(c, c);
    // Which way the wind blows, seen from where the camera looks.
    g.rotate(info.look - info.wind);
    g.fillStyle = '#fffaf0';
    g.strokeStyle = 'rgba(18,34,46,0.9)';
    g.lineWidth = 2 * k;
    g.beginPath();
    g.moveTo(0, -r * 0.74);
    g.lineTo(r * 0.24, -r * 0.18);
    g.lineTo(r * 0.08, -r * 0.24);
    g.lineTo(r * 0.08, r * 0.6);
    g.lineTo(-r * 0.08, r * 0.6);
    g.lineTo(-r * 0.08, -r * 0.24);
    g.lineTo(-r * 0.24, -r * 0.18);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  function describeRoute(info) {
    if (!info.route) return '';
    const metres = Math.round(info.route.length / 10) * 10;
    if (metres === 0) return '';
    const wet = Math.max(10, Math.round(info.route.wet / 10) * 10);
    if (!info.roadOpen) return `${metres} m, ${wet} m of it under water: sail it, or wait ${clock(info.roadTurns)}`;
    return `${metres} m, ${info.roadTurns < Infinity ? `the road stays dry for ${clock(info.roadTurns)}` : 'dry at any tide'}`;
  }

  function update(info, dt) {
    chart.drawMini(mini, info);
    drawCompass(info);
    drawDial(info);
    pips.forEach((p, i) => p.classList.toggle('lit', quest.beacons[i].lit));
    const goal = quest.beacon(quest.goal);
    write($('task-title'), quest.closed ? 'The ring is closed' : quest.ready() ? 'Carry the ember home' : `Relight ${goal.name}`);
    write($('task-route'), quest.closed ? 'The sea is yours to wander' : describeRoute(info));
    write($('task-count'), `${quest.beaconCount()} / 7`);
    for (const [kind, [found, all]] of Object.entries(quest.tally())) write($(`tally-${kind}`), `${found} / ${all}`);
    const share = quest.lit ? clamp(quest.flame / quest.capacity(), 0, 1) : 0;
    $('ember-fill').style.transform = `scaleX(${share.toFixed(3)})`;
    $('ember').classList.toggle('low', quest.lit && quest.flame < 20);
    $('ember').classList.toggle('out', !quest.lit);
    write($('ember-label'), quest.lit ? 'Ember' : 'Ember out');
    write($('oil'), '●'.repeat(quest.oil) + '○'.repeat(Math.max(0, quest.oilCapacity() - quest.oil)));
    write($('tide-label'), `${info.rising ? 'Flood' : 'Ebb'}, turns in ${clock(info.untilTurn)}`);
    const pace = info.riding ? `${Math.round(Math.abs(info.speed) * 3.6)} km/h   ${info.draw > 0.75 ? 'wind on the beam' : info.draw > 0.35 ? 'close to the wind' : 'head to wind, pedalling'}` : '';
    write($('pace'), pace);
    $('prompt').classList.toggle('show', Boolean(info.prompt));
    if (info.prompt) {
      write($('prompt-key'), info.prompt.key ?? '');
      $('prompt-key').hidden = !info.prompt.key;
      write($('prompt-text'), info.prompt.text);
    }
    toastTimer -= dt;
    talkTimer -= dt;
    $('toast').classList.toggle('show', toastTimer > 0);
    $('talk').classList.toggle('show', talkTimer > 0);

    const marker = $('marker');
    marker.classList.toggle('show', Boolean(info.marker));
    if (info.marker) {
      // A landmark behind the task panel is named just under it, not across it.
      const panel = $('task'), hidden = info.marker.x < panel.offsetLeft + panel.offsetWidth + 130;
      const y = hidden ? Math.max(info.marker.y, panel.offsetTop + panel.offsetHeight + 52) : info.marker.y;
      marker.style.transform = `translate(${info.marker.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      marker.style.setProperty('--lamp', goal.color);
      write($('marker-text'), `${goal.name}  ${Math.round(info.marker.distance)} m`);
    }
  }

  function updateChart(info) {
    const size = Math.round(full.clientWidth * density);
    if (size > 0 && full.width !== size) full.width = full.height = size;
    if (size > 0) chart.drawFull(full, info);
    rows.forEach((row, i) => {
      const b = quest.beacons[i];
      row.classList.toggle('lit', b.lit);
      row.classList.toggle('goal', b.id === quest.goal);
      write(row.querySelector('small'), b.lit ? (b.giftName ? `Lit. ${b.giftName}: ${b.giftText}` : 'Lit. Home fire') : `Dark, ${Math.round(Math.hypot(b.x - info.x, b.z - info.z))} m off`);
    });
    write($('chart-route'), describeRoute(info) || 'You are there');
    write($('chart-tide'), `The sea is ${info.rising ? 'rising' : 'falling'} and turns in ${clock(info.untilTurn)}`);
  }

  return {
    update, updateChart, rows, chartCanvas: full,
    toast(title, text = '', seconds = 4.5) {
      write($('toast-title'), title);
      write($('toast-text'), text);
      toastTimer = seconds;
    },
    talk(name, line, seconds = 9) {
      write($('talk-name'), name);
      write($('talk-line'), line);
      talkTimer = seconds;
    },
    screen(name) {
      document.body.dataset.screen = name;
    },
    ending() {
      write($('end-stats'), `${clock(quest.seconds)} on the road   ${(quest.distance / 1000).toFixed(1)} km travelled   ${quest.lamps.filter((l) => l.lit).length} waylamps lit   ${quest.glassCount()} of ${quest.glass.length} tide glass`);
    },
    announce: (text) => write($('status'), text),
  };
}
