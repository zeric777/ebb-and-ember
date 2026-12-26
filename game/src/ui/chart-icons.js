// The seven landmarks as a chart-maker would ink them: small flat pictures standing on 0, 0, about
// 34 units tall, with the same silhouettes the player steers by on the horizon.
const INK = '#2c2a33', PAPER = 'rgba(255,248,226,0.92)';
const STONE = '#8d9aa3', WHITE = '#f7f1e3', RED = '#c2523a', BONE = '#fbf3df', WOOD = '#6b4a37';

/** Two passes over the same strokes: a paper-coloured halo first, then the picture itself. */
function createPen(g, halo) {
  const finish = (fill, width) => {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = halo ? PAPER : INK;
    g.lineWidth = halo ? width + 5 : width;
    if (fill && !halo) {
      g.fillStyle = fill;
      g.fill();
    }
    g.stroke();
  };
  return {
    shape(fill, points) {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      finish(fill, 1.3);
    },
    disc(fill, x, y, r, from = 0, to = Math.PI * 2) {
      g.beginPath();
      g.arc(x, y, r, from, to);
      if (to - from < 6) g.closePath();
      finish(fill, 1.3);
    },
    line(points, width = 1.6) {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      finish(null, width);
    },
  };
}

function mill(pen, x, tall, blade) {
  pen.shape(WHITE, [[x - tall * 0.24, 0], [x + tall * 0.24, 0], [x + tall * 0.13, -tall], [x - tall * 0.13, -tall]]);
  pen.disc(RED, x, -tall, tall * 0.16, Math.PI, Math.PI * 2);
  for (const a of [0.5, 0.5 + Math.PI / 2]) pen.line([[x - Math.cos(a) * blade, -tall - Math.sin(a) * blade], [x + Math.cos(a) * blade, -tall + Math.sin(a) * blade]], 2);
}

const PICTURES = {
  hearth(pen) {
    pen.shape(WHITE, [[-6.5, 0], [6.5, 0], [4, -25], [-4, -25]]);
    pen.shape('#2f8f92', [[-5.9, -6], [5.9, -6], [5.3, -12], [-5.3, -12]]);
    pen.shape('#2f8f92', [[-4.8, -17], [4.8, -17], [4.3, -22], [-4.3, -22]]);
    pen.shape('#ffd873', [[-3.6, -25], [3.6, -25], [3.6, -31], [-3.6, -31]]);
    pen.shape(RED, [[-5.4, -31], [5.4, -31], [0, -37]]);
  },
  mill(pen) {
    mill(pen, -17, 17, 9);
    mill(pen, 17, 15, 8);
    mill(pen, 0, 26, 13);
  },
  whale(pen) {
    pen.line([[-23, -3], [-14, -14], [0, -20], [13, -16], [19, -9]], 3);
    for (const [x, top] of [[-15, -13], [-9, -16.5], [-3, -19], [3, -19], [9, -17]]) pen.line([[x, top], [x + 2.4, top * 0.5], [x + 0.6, 0]], 2);
    pen.shape(BONE, [[13, -12], [21, -15], [29, -6], [29, -1], [15, -1]]);
  },
  rust(pen) {
    pen.shape(WOOD, [[-4.5, 0], [4.5, 0], [2.6, -14], [8, -21], [-8, -21], [-2.6, -14]]);
    for (const [fill, x, y, r] of [['#c44c2c', -11, -22, 9], ['#e88a36', 11, -22, 9], ['#d9682d', 0, -30, 11], ['#f0a94a', 1, -20, 7]]) pen.disc(fill, x, y, r);
  },
  bell(pen) {
    const lean = ([x, y]) => [x - y * 0.13, y];
    pen.shape(STONE, [[-6.5, 0], [6.5, 0], [5.6, -27], [-5.6, -27]].map(lean));
    pen.shape('#33424c', [[-2.8, -16], [2.8, -16], [2.8, -24], [-2.8, -24]].map(lean));
    pen.shape(RED, [[-7, -27], [7, -27], [0, -38]].map(lean));
  },
  red(pen) {
    pen.shape('#b5502f', [[-26, 0], [-25, -9], [-17, -9], [-16, 0]]);
    pen.shape('#b5502f', [[16, 0], [17, -13], [25, -13], [27, 0]]);
    const arc = (r, from, to) => Array.from({ length: 13 }, (_, i) => { const a = from + ((to - from) * i) / 12; return [Math.cos(a) * r, -Math.sin(a) * r * 1.35]; });
    pen.shape('#d97a4a', [...arc(17, Math.PI, 0), ...arc(8.5, 0, Math.PI)]);
  },
  skarn(pen) {
    pen.shape(WHITE, [[-15, 0], [-9, 0], [-9.6, -23], [-14.4, -23]]);
    pen.shape(RED, [[-16, -23], [-8, -23], [-12, -30]]);
    pen.line([[3, -17], [19, -29]], 4);
    pen.disc('#c98d49', 2, -10, 10, Math.PI, Math.PI * 2);
    pen.shape(WHITE, [[-9, 0], [13, 0], [13, -10], [-9, -10]]);
  },
};

/** Draw one landmark's picture with its foot at x, y. */
export function drawLandmark(g, id, x, y, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  for (const halo of [true, false]) PICTURES[id](createPen(g, halo));
  g.restore();
}
