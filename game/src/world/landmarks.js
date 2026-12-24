// The seven landmarks, each with a silhouette you can name from the far side of the map. A model is
// built around its pad (y = 0 at the ground) and returned with whatever turns or swings on it.
import { createRandom, pose } from '../engine/math.js';
import { buildMesh } from '../engine/mesh-builder.js';

const STONE = '#cfc7b8', STONE_DARK = '#9d9688', TIMBER = '#7a5638', TIMBER_DARK = '#54392a', GLASS = '#ffe2a0', WHITE = '#f4efe4', TEAL = '#2f8f92', ROOF = '#b9503c';

/** A lamp room: gallery, posts, cap. The flame itself is drawn by the quest's glow. */
function lampRoom(m, x, y, z, r, roof) {
  m.column(x, y - 1.2, z, 1.2, r * 1.15, r * 1.7, 10, STONE_DARK);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    m.box(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.35, 5, 0.35, TIMBER_DARK);
    m.box(x + Math.sin(a) * r * 1.55, y, z + Math.cos(a) * r * 1.55, 0.18, 1.3, 0.18, TIMBER_DARK);
  }
  m.column(x, y, z, 1, r * 0.45, r * 0.6, 8, '#3a3f49');
  m.lathe(x, z, [[y + 5, r * 1.35], [y + 7.4, r * 0.75], [y + 9, 0.35], [y + 11, 0.1]], 10, roof);
}

function cottage(m, x, z, yaw, wall, roof, size = 1, y = 0) {
  m.at(pose(x, y, z, yaw, 0, 0, size), () => {
    m.box(0, -1.5, 0, 7, 4.7, 5.4, wall);
    m.quad([-4, 2.9, 3.4], [4, 2.9, 3.4], [3.6, 6.4, 0], [-3.6, 6.4, 0], roof);
    m.quad([4, 2.9, -3.4], [-4, 2.9, -3.4], [-3.6, 6.4, 0], [3.6, 6.4, 0], roof);
    m.triangle([3.5, 3.1, 2.7], [3.5, 3.1, -2.7], [3.5, 6.2, 0], wall);
    m.triangle([-3.5, 3.1, -2.7], [-3.5, 3.1, 2.7], [-3.5, 6.2, 0], wall);
    m.box(2.2, 4.2, -1, 0.9, 3.4, 0.9, STONE_DARK);
    m.box(0, -0.2, 2.75, 1.2, 2.3, 0.2, TIMBER_DARK);
    m.lit(0.75, () => {
      m.box(-2.2, 0.9, 2.73, 1.1, 1.1, 0.16, GLASS);
      m.box(2.2, 0.9, 2.73, 1.1, 1.1, 0.16, GLASS);
      m.box(3.52, 0.9, 0, 0.12, 1.1, 1.1, GLASS);
    });
  });
}

function hearthLight() {
  const still = buildMesh((m) => {
    m.column(0, -3, 0, 5, 10, 9, 12, STONE_DARK);
    const rings = [];
    for (let i = 0; i <= 8; i += 1) rings.push([2 + i * 4.8, 6.6 - i * 0.36, i % 2 === 0 ? WHITE : TEAL]);
    m.lathe(0, 0, rings, 14, WHITE);
    m.lit(0.7, () => [8, 18, 28].forEach((y, i) => m.box(Math.sin(i) * (6 - y * 0.07), y, Math.cos(i) * (6 - y * 0.07), 1.2, 2, 1.2, GLASS)));
    lampRoom(m, 0, 41.6, 0, 3.1, ROOF);
    cottage(m, -15, 4, 0.5, WHITE, ROOF);
    cottage(m, -13, -14, 2.4, '#e9d6b4', TEAL, 0.9);
  });
  return { still, moving: [] };
}

function threeSisters() {
  const places = [[0, 0, 1], [-23, -13, 0.78], [22, -17, 0.7]];
  const still = buildMesh((m) => {
    places.forEach(([x, z, s], i) => {
      m.lathe(x, z, [[-3, 7 * s], [2, 6.6 * s, STONE], [14 * s, 5.2 * s, WHITE], [34 * s, 3.6 * s, '#e8dcc2']], 10, STONE_DARK);
      if (i === 0) lampRoom(m, 0, 43.6, 0, 2.6, ROOF);
      m.lathe(x, z, [[34 * s, 4.5 * s], [37 * s, 3.9 * s], [42 * s, 1.4 * s]], 10, i === 0 ? TEAL : ROOF);
      m.box(x, 28.6 * s, z + 4.4 * s, 1, 1, 3.4, TIMBER_DARK);
      m.box(x, 0, z + 6 * s, 2.2, 4, 1.4, TIMBER_DARK);
      m.lit(0.7, () => m.box(x, 14 * s, z + 4.9 * s, 1.3, 2, 0.8, GLASS));
    });
  });
  const blades = buildMesh((m) => {
    m.at(pose(0, 0, 0, 0, Math.PI / 2, 0), () => m.column(0, -0.6, 0, 1.4, 1.1, 0.7, 8, TIMBER_DARK));
    for (let k = 0; k < 4; k += 1) {
      m.at(pose(0, 0, 0.3, 0, 0, (k * Math.PI) / 2), () => {
        m.box(0, 0, 0, 0.45, 17, 0.3, TIMBER);
        m.box(1.35, 3, 0.12, 2.5, 13.4, 0.12, k % 2 ? '#f6e9cf' : '#e4b04a');
        for (let r = 0; r < 5; r += 1) m.box(1.3, 3.6 + r * 2.9, 0.24, 2.6, 0.2, 0.12, TIMBER);
      });
    }
  });
  const moving = places.map(([x, z, s]) => ({
    builder: blades,
    place: (time, wind, lit) => pose(x, 29 * s, z + 6.2 * s, 0, 0, -time * (lit ? 0.85 : 0.12) - x, s),
  }));
  return { still, moving };
}

function whalefall() {
  const bone = '#efe6d2', old = '#d6c8ab';
  const still = buildMesh((m) => {
    const spine = Array.from({ length: 19 }, (_, i) => [0, 19 + Math.sin((i / 18) * Math.PI) * 8 - i * 0.35, 30 - i * 4.2]);
    m.tube(spine, (t) => 2.3 - t * 1.5, 7, bone);
    spine.forEach((p, i) => i % 2 === 0 && m.box(0, p[1] + 1, p[2], 0.8, 3.6 - i * 0.1, 1.5, old, 0.4));
    for (let i = 1; i < 14; i += 1) {
      const [, y, z] = spine[i];
      const width = 8 + Math.sin(((i + 1) / 15) * Math.PI) * 10;
      for (const side of [-1, 1]) {
        const points = Array.from({ length: 9 }, (_, k) => {
          const a = (k / 8) * 2.5;
          return [side * Math.sin(a) * width, y - (1 - Math.cos(a)) * (y + 3) * 0.56, z + Math.sin(a) * 1.8];
        });
        m.tube(points, (t) => 1.15 - t * 0.8, 6, i % 3 ? bone : old);
      }
    }
    m.at(pose(0, 9, 42, 0, 0.32, 0), () => {
      m.blob(0, 5, -3, 7.5, 6.5, 9, bone, 0.12, createRandom(4), 6, 9);
      m.box(0, 0.5, 9, 9, 4.6, 19, bone, 0.55);
      m.box(-3.4, -5, 9, 1.4, 2, 20, old, 0.8);
      m.box(3.4, -5, 9, 1.4, 2, 20, old, 0.8);
      m.blob(-6.3, 5, 0, 1.6, 2, 2.2, '#4a4136');
      m.blob(6.3, 5, 0, 1.6, 2, 2.2, '#4a4136');
    });
    m.tube([[0, 26, 2], [0, 37, 2]], () => 0.45, 6, TIMBER_DARK);
    m.column(0, 31, 2, 1.1, 2.4, 3, 8, '#3a3f49');
    m.lathe(0, 2, [[36.4, 3.3], [39.2, 0.2]], 8, TEAL);
    for (const x of [-22, 24]) m.tube([[x, -2, -6], [x * 0.98, 7, -7], [x * 0.9, 13, -11]], (t) => 1.1 - t, 6, old);
  });
  return { still, moving: [] };
}

function grandmotherOak() {
  const bark = '#5f4636', barkLight = '#77583f';
  const leaves = ['#d9682d', '#e88a36', '#c44c2c', '#f0a94a', '#b8432f'];
  const still = buildMesh((m) => {
    const random = createRandom(77);
    m.lathe(0, 0, [[-4, 12], [1, 8.6], [8, 6.4, barkLight], [20, 5.6], [31, 6.6, barkLight], [38, 4]], 11, bark, 0.16);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + random() * 0.4, far = 16 + random() * 7;
      m.tube([[Math.sin(a) * 5, 5, Math.cos(a) * 5], [Math.sin(a) * 11, 1.6, Math.cos(a) * 11], [Math.sin(a) * far, -2, Math.cos(a) * far]], (t) => 2.4 - t * 2, 6, bark);
    }
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + 0.3, out = 21 + random() * 9, top = 38 + random() * 13;
      m.tube([[Math.sin(a) * 3, 25 + random() * 5, Math.cos(a) * 3], [Math.sin(a) * out * 0.55, top - 8, Math.cos(a) * out * 0.55], [Math.sin(a) * out, top, Math.cos(a) * out]], (t) => 2.6 - t * 2, 6, barkLight);
      m.blob(Math.sin(a) * out, top + 3, Math.cos(a) * out, 12 + random() * 4, 8 + random() * 2, 12 + random() * 4, leaves[i % 5], 0.42, random, 6, 9);
    }
    m.blob(0, 58, 0, 19, 12, 19, leaves[1], 0.36, random, 7, 11);
    m.blob(-9, 51, 8, 15, 10, 14, leaves[0], 0.4, random, 6, 10);
    m.blob(11, 53, -6, 15, 10, 15, leaves[3], 0.4, random, 6, 10);
    // The bough the lamp hangs from, and a door for the forester.
    m.tube([[3, 27, 5], [8, 33, 13], [9, 33, 18]], (t) => 1.7 - t, 6, bark);
    m.box(9, 28.6, 18, 0.14, 4.4, 0.14, '#2f2a28');
    m.lathe(9, 18, [[28.4, 2.2], [30, 0.3]], 8, '#3a3f49');
    m.box(0, 0, 7.6, 2.6, 4.4, 2, TIMBER_DARK);
    m.lit(0.8, () => {
      m.blob(3.2, 9, 6.2, 0.9, 1.2, 0.6, GLASS);
      m.blob(-2.6, 14, 5.6, 0.8, 1, 0.6, GLASS);
    });
  });
  return { still, moving: [], lampAt: [9, 27, 18] };
}

function drownedBelfry() {
  const lean = pose(0, 0, 0, 0, 0, 0.1);
  const slate = '#7f8f96', slateDark = '#5c6b73', weed = '#4f7a5e';
  const still = buildMesh((m) => {
    m.at(lean, () => {
      m.box(0, -5, 0, 14, 9, 14, slateDark, 0.92);
      m.box(0, 4, 0, 11.4, 22, 11.4, slate, 0.92);
      m.box(0, 26, 0, 12.4, 1.4, 12.4, slateDark);
      for (const [x, z] of [[-4.6, -4.6], [4.6, -4.6], [4.6, 4.6], [-4.6, 4.6]]) m.box(x, 27.4, z, 2, 10, 2, slate);
      m.box(0, 37.4, 0, 12.6, 1.6, 12.6, slateDark);
      m.lathe(0, 0, [[39, 6.6], [42.5, 4.4]], 4, slate, 0);
      for (let i = 0; i < 4; i += 1) m.box([-3, 3, 3, -3][i], 42, [-3, -3, 3, 3][i], 0.6, 6.4, 0.6, TIMBER_DARK);
      m.lathe(0, 0, [[48, 5], [57, 0.1]], 4, ROOF, 0);
      for (const y of [9, 17]) for (const z of [-5.6, 5.6]) m.box(0, y, z, 1.8, 4, 0.5, '#26323a');
      m.lathe(0, 0, [[4, 8.3], [5.4, 7.9]], 4, weed, 0);
    });
    // The nave the sea took: broken walls and arches walking off into the marsh.
    [[-13, 0, 9], [-20, 0, 6], [-28, 0, 4], [-13, -14, 7], [-21, -14, 5]].forEach(([x, z, h], i) => m.box(x, -3, z - 2, 2, h + 3, 2.4, i % 2 ? slate : slateDark, 0.8));
    m.tube([[-13, 8, -2], [-13, 12, -8], [-13, 8, -16]], () => 0.9, 5, slate);
    m.box(17, -1.4, -14, 7, 2.6, 3, slate, 0.8);
  });
  const bell = buildMesh((m) => m.lathe(0, 0, [[-4.6, 3], [-3.8, 2.5], [-1.4, 1.8], [0, 0.7], [0.4, 0.1]], 10, '#c99a45'));
  return { still, moving: [{ builder: bell, place: (time, wind, lit) => pose(-3.5, 36.4, 0, 0, 0, 0.1 + (lit ? Math.sin(time * 1.7) * 0.28 : 0)) }], lampAt: [-4.6, 45, 0] };
}

function needlesEye() {
  const red = ['#c65f3c', '#d97a4a', '#a94a34', '#e39a63'];
  const still = buildMesh((m) => {
    const random = createRandom(19);
    const arch = Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI;
      return [Math.cos(a) * 23 + (random() - 0.5) * 2.2, Math.sin(a) ** 0.8 * 39 - 4, (random() - 0.5) * 3];
    });
    m.tube(arch, (t) => 9.5 - Math.sin(t * Math.PI) * 4.4 + random() * 1.4, 8, (t) => red[Math.floor(t * 23) % 4]);
    for (const [x, z, h, r] of [[37, -9, 27, 6], [-37, 7, 19, 7], [-31, -13, 33, 5], [33, 13, 12, 5]]) {
      m.lathe(x, z, [[-4, r * 1.3], [h * 0.3, r, red[1]], [h * 0.55, r * 1.12, red[2]], [h * 0.8, r * 0.8, red[3]], [h, r * 0.9], [h + 0.5, 0]], 8, red[0], 0.2);
    }
    m.tube([[0, 39, 0], [0, 44, 0]], () => 0.4, 6, TIMBER_DARK);
    m.lathe(0, 0, [[39.4, 2.6], [40.4, 3.2], [40.5, 0]], 8, '#3a3f49');
    m.lathe(0, 0, [[44.6, 3.4], [47.4, 0.2]], 8, TEAL);
    cottage(m, 17, 16, 2.7, '#e8b48a', '#8a3f34', 0.85);
  });
  return { still, moving: [], lampAt: [0, 42, 0] };
}

function observatory() {
  const still = buildMesh((m) => {
    m.column(0, -5, 0, 8, 17, 15.5, 12, STONE_DARK);
    m.column(0, 3, 0, 12, 12, 11.4, 14, STONE);
    m.lathe(0, 0, [[15, 12.6], [16, 12.8], [16, 11.6]], 14, TEAL);
    m.lathe(0, 0, [[16, 11.6], [20, 10.9, '#c98d49'], [24, 8.6], [27, 5, '#c98d49'], [28.6, 0]], 14, '#b97d3e');
    m.at(pose(0, 18, 0, 0.6, -0.75, 0), () => {
      m.tube([[0, 0, 2], [0, 0, 20]], () => 2.2, 10, '#49566a');
      m.tube([[0, 0, 20], [0, 0, 22]], () => 2.8, 10, '#e2b35c');
    });
    m.column(-14, -2, -6, 24, 3.6, 2.8, 10, WHITE);
    lampRoom(m, -14, 27.5, -6, 2.3, ROOF);
    m.column(-14, 22, -6, 4.5, 2.8, 2.6, 10, TEAL);
    cottage(m, 14, -9, -0.7, STONE, '#5a6478', 0.9);
    m.lit(0.8, () => {
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        m.box(Math.sin(a) * 11.7, 7.5, Math.cos(a) * 11.7, 1.4, 2.8, 1.4, GLASS);
      }
    });
  });
  return { still, moving: [], lampAt: [-14, 30, -6] };
}

export const LANDMARK_MODELS = {
  hearth: hearthLight, mill: threeSisters, whale: whalefall, rust: grandmotherOak, bell: drownedBelfry, red: needlesEye, skarn: observatory,
};

/** Circles [x, z, radius] around each pad's centre that nobody walks through. */
export const LANDMARK_WALLS = {
  hearth: [[0, 0, 9.4], [-15, 4, 5], [-13, -14, 4.6]],
  mill: [[0, 0, 7.2], [-23, -13, 5.8], [22, -17, 5.4]],
  whale: [[0, 46, 9], [0, 55, 6]],
  rust: [[0, 0, 9]],
  bell: [[0, 0, 8.6], [-13, -2, 2], [-20, -2, 2], [-13, -16, 2]],
  red: [[23, 0, 8.5], [-23, 0, 8.5], [37, -9, 7], [-37, 7, 8], [-31, -13, 6], [17, 16, 4.6]],
  skarn: [[0, 0, 15.6], [-14, -6, 4], [14, -9, 5]],
};

export { cottage };
