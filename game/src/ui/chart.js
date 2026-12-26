// The chart: painted from the same ground the world is built from, with the sea drawn at its height
// right now, so sandbanks come and go on paper as they do outside. Also feeds the round minimap.
import { WORLD } from '../config.js';
import { clamp, lerp, smoothstep } from '../engine/math.js';
import { ISLANDS } from '../world/atlas.js';
import { COLOR_SIZE } from '../world/terrain.js';
import { drawLandmark } from './chart-icons.js';

const SIZE = COLOR_SIZE;
const ROWS_PER_STEP = 48;
const INK = '#2c2a33';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

export function createChart(terrain, quest) {
  const base = document.createElement('canvas');
  base.width = SIZE;
  base.height = SIZE;
  const paint = base.getContext('2d');
  const image = paint.createImageData(SIZE, SIZE);
  const heights = new Float32Array(SIZE * SIZE), shades = new Float32Array(SIZE * SIZE), owner = new Uint8Array(SIZE * SIZE);
  const meters = WORLD.size / SIZE;
  const toWorld = (p) => p * meters - WORLD.size / 2;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const wx = toWorld(x + 0.5), wz = toWorld(y + 0.5), i = y * SIZE + x;
      const h = terrain.height(wx, wz);
      heights[i] = h;
      owner[i] = ISLANDS.indexOf(terrain.island(wx, wz));
      if (h > -3) {
        const n = terrain.normal(wx, wz);
        shades[i] = clamp(0.98 + (-n[0] * 0.75 - n[2] * 0.75) * 0.85, 0.5, 1.4);
        // Contour lines every twelve metres.
        const step = Math.floor(h / 12);
        if (h > 6 && (Math.floor(terrain.height(wx + meters, wz) / 12) !== step || Math.floor(terrain.height(wx, wz + meters) / 12) !== step)) shades[i] *= 0.8;
      }
    }
  }

  let row = 0;
  function paintRows(sea, count) {
    const known = ISLANDS.map((i) => quest.explored.has(i.id));
    const first = row, d = image.data, c = terrain.colors;
    for (let k = 0; k < count && row < SIZE; k += 1, row += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const i = row * SIZE + x, o = i * 4, h = heights[i];
        let r, g, b;
        if (h > sea) {
          const s = shades[i];
          r = c[o] * s;
          g = c[o + 1] * s;
          b = c[o + 2] * s;
          if (!known[owner[i]]) {
            const grey = (r + g + b) / 3;
            r = lerp(r, 120 + grey * 0.5, 0.62);
            g = lerp(g, 108 + grey * 0.48, 0.62);
            b = lerp(b, 84 + grey * 0.42, 0.62);
          }
          if (h - sea < 0.45) { r = lerp(r, 255, 0.3); g = lerp(g, 246, 0.3); b = lerp(b, 214, 0.3); }
        } else {
          const t = smoothstep(0, 9, sea - h);
          r = lerp(128, 40, t);
          g = lerp(196, 106, t);
          b = lerp(190, 128, t);
          if (Math.floor((sea - h) / 2.4) !== Math.floor((sea - heights[Math.max(0, i - 1)]) / 2.4) && sea - h < 9) { r += 16; g += 16; b += 14; }
        }
        d[o] = r;
        d[o + 1] = g;
        d[o + 2] = b;
        d[o + 3] = 255;
      }
    }
    paint.putImageData(image, 0, 0, 0, first, SIZE, row - first);
    if (row >= SIZE) row = 0;
  }

  const at = (view, x, z) => [(x - view.x) * view.scale + view.w / 2, (z - view.z) * view.scale + view.h / 2];

  function beaconMark(g, x, y, r, b, isGoal, time) {
    g.save();
    g.translate(x, y);
    if (b.lit) {
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.7);
      glow.addColorStop(0, `${b.color}cc`);
      glow.addColorStop(1, `${b.color}00`);
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, 0, r * 2.7, 0, 7);
      g.fill();
    }
    if (isGoal) {
      g.strokeStyle = '#fff6da';
      g.lineWidth = r * 0.24;
      g.beginPath();
      g.arc(0, 0, r * (1.55 + Math.sin(time * 3) * 0.12), 0, 7);
      g.stroke();
    }
    g.fillStyle = b.lit ? b.color : '#3a3842';
    g.strokeStyle = b.lit ? '#fff8e4' : '#e8dcc0';
    g.lineWidth = r * 0.2;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    g.stroke();
    // A small flame, dark until the beacon is lit.
    g.fillStyle = b.lit ? '#fffdf0' : '#8d8794';
    g.beginPath();
    g.moveTo(0, -r * 0.68);
    g.bezierCurveTo(r * 0.75, -r * 0.05, r * 0.45, r * 0.62, 0, r * 0.62);
    g.bezierCurveTo(-r * 0.45, r * 0.62, -r * 0.6, 0, 0, -r * 0.68);
    g.fill();
    g.restore();
  }

  function routeLine(g, view, route, width, time) {
    if (!route || route.points.length < 2) return;
    const trace = () => {
      g.beginPath();
      route.points.forEach(([x, z], i) => {
        const [px, py] = at(view, x, z);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(48,26,22,0.8)';
    g.lineWidth = width * 2.1;
    trace();
    g.stroke();
    g.strokeStyle = '#ffcf5e';
    g.lineWidth = width;
    g.setLineDash([width * 2.4, width * 1.9]);
    g.lineDashOffset = -time * width * 3;
    trace();
    g.stroke();
    g.setLineDash([]);
  }

  function arrow(g, x, y, yaw, size) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - yaw);
    g.beginPath();
    g.moveTo(0, -size * 1.25);
    g.lineTo(size * 0.85, size);
    g.lineTo(0, size * 0.5);
    g.lineTo(-size * 0.85, size);
    g.closePath();
    g.fillStyle = '#d9432f';
    g.strokeStyle = '#fffaf0';
    g.lineWidth = size * 0.32;
    g.stroke();
    g.fill();
    g.restore();
  }

  function marks(g, view, info, k) {
    for (const l of quest.lamps) {
      const [x, y] = at(view, l.x, l.z);
      g.beginPath();
      g.arc(x, y, (l.lit ? 4.4 : 2.7) * k, 0, 7);
      g.fillStyle = l.lit ? '#ffd873' : '#4a4650';
      g.fill();
      g.strokeStyle = l.lit ? '#a4501f' : '#efe4c8';
      g.lineWidth = 1.2 * k;
      g.stroke();
    }
    if (quest.gifts.has('star')) {
      g.fillStyle = '#e8fbff';
      for (const s of quest.glass) {
        if (s.taken) continue;
        const [x, y] = at(view, s.x, s.z);
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.fillRect(-3 * k, -3 * k, 6 * k, 6 * k);
        g.restore();
      }
    }
    quest.pins.forEach(([px, pz], i) => {
      const [x, y] = at(view, px, pz);
      g.fillStyle = '#d9432f';
      g.strokeStyle = '#fff';
      g.lineWidth = 2 * k;
      g.beginPath();
      g.arc(x, y - 13 * k, 8 * k, Math.PI * 0.8, Math.PI * 2.2);
      g.lineTo(x, y);
      g.closePath();
      g.stroke();
      g.fill();
      g.fillStyle = '#fff';
      g.font = `700 ${10 * k}px ${SERIF}`;
      g.textAlign = 'center';
      g.fillText(String(i + 1), x, y - 9.4 * k);
    });
    const [cx, cy] = at(view, info.cart.x, info.cart.z);
    if (!info.riding) {
      g.fillStyle = '#fff6df';
      g.strokeStyle = '#26606a';
      g.lineWidth = 2 * k;
      g.beginPath();
      g.moveTo(cx, cy - 10 * k);
      g.lineTo(cx + 8 * k, cy + 4 * k);
      g.lineTo(cx - 5 * k, cy + 4 * k);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  /** The whole archipelago, drawn into a square canvas. */
  function drawFull(canvas, info) {
    const g = canvas.getContext('2d'), w = canvas.width, k = w / 800;
    const view = { x: 0, z: -120, scale: w / 2260, w, h: w };
    g.clearRect(0, 0, w, w);
    const [ox, oy] = at(view, -WORLD.size / 2, -WORLD.size / 2);
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#286a80';
    g.fillRect(0, 0, w, w);
    g.drawImage(base, ox, oy, WORLD.size * view.scale, WORLD.size * view.scale);
    g.strokeStyle = 'rgba(255,250,230,0.13)';
    g.lineWidth = k;
    for (let i = -1000; i <= 1000; i += 250) {
      const [x] = at(view, i, 0), [, y] = at(view, 0, i);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, w);
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    routeLine(g, view, info.route, 4.6 * k, info.time);
    marks(g, view, info, k * 1.15);
    g.textAlign = 'center';
    for (const island of ISLANDS) {
      const big = island.r > 200, [x, y] = at(view, island.x, island.z + island.r * (big ? 0.72 : 1.25));
      g.font = `italic 600 ${(big ? 21 : 13.5) * k}px ${SERIF}`;
      g.lineWidth = 4 * k;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,248,226,0.86)';
      g.strokeText(island.name, x, y);
      g.fillStyle = INK;
      g.fillText(island.name, x, y);
    }
    for (const b of quest.beacons) {
      const [x, y] = at(view, b.x, b.z);
      beaconMark(g, x, y, 11.5 * k, b, b.id === quest.goal, info.time);
      drawLandmark(g, b.id, x, y - (b.id === quest.goal ? 19 : 14) * k, 1.45 * k);
    }
    arrow(g, ...at(view, info.x, info.z), info.yaw, 11 * k);
    drawRose(g, 74 * k, 78 * k, 46 * k, info.wind);
  }

  function drawRose(g, x, y, r, wind) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(255,248,226,0.88)';
    g.beginPath();
    g.arc(0, 0, r * 1.16, 0, 7);
    g.fill();
    for (let i = 0; i < 8; i += 1) {
      g.save();
      g.rotate((i * Math.PI) / 4);
      g.fillStyle = i === 0 ? '#d9432f' : INK;
      g.beginPath();
      g.moveTo(0, -r * (i % 2 ? 0.5 : 0.86));
      g.lineTo(r * 0.12, 0);
      g.lineTo(-r * 0.12, 0);
      g.fill();
      g.restore();
    }
    g.rotate(Math.PI - wind);
    g.strokeStyle = '#2f8f92';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.moveTo(0, r);
    g.lineTo(0, -r);
    g.lineTo(-r * 0.2, -r * 0.7);
    g.moveTo(0, -r);
    g.lineTo(r * 0.2, -r * 0.7);
    g.stroke();
    g.restore();
  }

  /** The round minimap: north up, centred on the traveller. */
  function drawMini(canvas, info) {
    const g = canvas.getContext('2d'), w = canvas.width, k = w / 210;
    const view = { x: info.x, z: info.z, scale: (w / 430) * info.miniZoom, w, h: w };
    g.save();
    g.clearRect(0, 0, w, w);
    g.beginPath();
    g.arc(w / 2, w / 2, w / 2 - 2 * k, 0, 7);
    g.clip();
    g.fillStyle = '#286a80';
    g.fillRect(0, 0, w, w);
    const [ox, oy] = at(view, -WORLD.size / 2, -WORLD.size / 2);
    g.drawImage(base, ox, oy, WORLD.size * view.scale, WORLD.size * view.scale);
    routeLine(g, view, info.route, 4 * k, info.time);
    marks(g, view, info, k * 1.25);
    for (const b of quest.beacons) {
      let [x, y] = at(view, b.x, b.z);
      const dx = x - w / 2, dy = y - w / 2, d = Math.hypot(dx, dy), rim = w / 2 - 15 * k;
      if (d > rim) {
        if (b.id !== quest.goal) continue;
        x = w / 2 + (dx / d) * rim;
        y = w / 2 + (dy / d) * rim;
      }
      beaconMark(g, x, y, 8.5 * k, b, b.id === quest.goal, info.time);
    }
    arrow(g, w / 2, w / 2, info.yaw, 9 * k);
    g.restore();
  }

  return {
    drawFull, drawMini,
    /** Repaint a few rows, so the coastline follows the tide without a hitch. */
    step: (sea) => paintRows(sea, ROWS_PER_STEP),
    repaint(sea) {
      row = 0;
      paintRows(sea, SIZE);
    },
    /** World position under a point (0..1, 0..1) of the full chart. */
    pick: (u, v) => [(u - 0.5) * 2260, (v - 0.5) * 2260 - 120],
  };
}
