// The hand-drawn plan of the archipelago: islands, the causeways and roads between them, the seven
// beacons with what each one teaches, and the keepers who stand by them. Everything the terrain, the
// chart and the quest know about places comes from here.

/** biome: how the ground is shaped and coloured. `bar` on a way is how high its sandbank stands. */
export const ISLANDS = [
  { id: 'hearth', name: 'Hearthholm', x: 0, z: 560, r: 270, biome: 'meadow' },
  { id: 'mill', name: 'Millrow Downs', x: -640, z: 400, r: 285, biome: 'barley' },
  { id: 'whale', name: 'Whalefall Dunes', x: 660, z: 440, r: 290, biome: 'dune' },
  { id: 'rust', name: 'Rustwood', x: -700, z: -330, r: 330, biome: 'autumn' },
  { id: 'bell', name: 'Bellmarsh', x: -30, z: 20, r: 235, biome: 'marsh' },
  { id: 'red', name: 'The Redsteps', x: 720, z: -290, r: 320, biome: 'mesa' },
  { id: 'skarn', name: 'Skarn', x: 40, z: -760, r: 370, biome: 'alpine' },
  { id: 'gull', name: 'Gull Skerry', x: 345, z: 175, r: 85, biome: 'dune' },
  { id: 'moss', name: 'Moss Tooth', x: -345, z: 185, r: 80, biome: 'meadow' },
  { id: 'cinder', name: 'Cinder Rocks', x: 330, z: -160, r: 80, biome: 'mesa' },
  { id: 'fern', name: 'Fernlet', x: -330, z: -180, r: 90, biome: 'autumn' },
  { id: 'last', name: 'Lastlight Isle', x: 1010, z: 90, r: 95, biome: 'meadow' },
  { id: 'cold', name: 'Coldkey', x: -340, z: -900, r: 95, biome: 'alpine' },
];

/** A lamp's height is above its island's pad; `foot` is where its brazier stands beside it. */
export const BEACONS = [
  {
    id: 'hearth', name: 'The Hearth Light', x: 0, z: 590, lamp: 45, foot: [15, -9], color: '#ffb257',
    keeper: 'Old Marrow', line: 'Six lights are out, Wick. Carry the ember while it lasts, and mind the tide: it opens as many roads as it closes.',
  },
  {
    id: 'mill', name: 'The Three Sisters', x: -665, z: 380, lamp: 47, foot: [13, 13], color: '#ffd36b', gift: 'sail',
    giftName: 'Broad Sail', giftText: 'Your sail-cart catches a quarter more wind.',
    keeper: 'Miller Tansy', line: 'The sisters only turn for a lit lamp. Watch my sails: they always point you the wind.',
  },
  {
    id: 'whale', name: 'Whalefall', x: 690, z: 455, lamp: 34, foot: [17, 8], color: '#8ff0e0', gift: 'oil',
    giftName: 'Whale-Lamp Oil', giftText: 'Your ember burns nearly half as long again.',
    keeper: 'Dunewife Osk', line: 'Wrecks lie on the sandbanks round here. You will only find them when the sea steps back.',
  },
  {
    id: 'rust', name: 'Grandmother Oak', x: -720, z: -345, lamp: 27, foot: [19, 10], color: '#ff8a4a', gift: 'cloak',
    giftName: 'Leaf Cloak', giftText: 'Hold Space in the air to glide.',
    keeper: 'Forester Ibb', line: 'She was old before the sea came. Climb high, spread your arms, and she will teach you falling slowly.',
  },
  {
    id: 'bell', name: 'The Drowned Belfry', x: -40, z: 5, lamp: 46, foot: [15, 12], color: '#a9c8ff', gift: 'bell',
    giftName: 'Tide Bell', giftText: 'Press T to ring the tide around.',
    keeper: 'Sexton Reed', line: 'One bell calls the water in, the next one sends it home. Nobody has rung it for forty years.',
  },
  {
    id: 'red', name: "The Needle's Eye", x: 745, z: -315, pad: 34, lamp: 40, foot: [6, 20], color: '#ff6f61', gift: 'boots',
    giftName: 'Nailed Boots', giftText: 'You can climb slopes that used to throw you off.',
    keeper: 'Mason Kell', line: 'Sail through the arch at sunset and the whole coast lines up behind it. Then you know the way home.',
  },
  {
    id: 'skarn', name: 'Skarn Observatory', x: 40, z: -770, pad: 158, lamp: 33, foot: [14, 13], color: '#cfe6ff', gift: 'star',
    giftName: 'Star Chart', giftText: 'Every hidden tide glass now shows on your chart.',
    keeper: 'Astronomer Vey', line: 'From up here the seven lights make one shape. I should like to see it once before I die.',
  },
];

/** Where ways meet: the beacons by id, and the junctions named here. */
export const JUNCTIONS = { skarnfoot: [70, -470], moss: [-345, 185], gull: [345, 175], cinder: [330, -160], fern: [-330, -180] };

/** Turns of the road up Skarn, from its foot to the observatory. */
function mountainRoad() {
  const points = [];
  const turns = 1.6, steps = 60;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = 0.1 + t * turns * Math.PI * 2;
    const radius = 278 * (1 - t) ** 0.9 + 24;
    points.push([40 + Math.sin(angle) * radius, -770 + Math.cos(angle) * radius]);
  }
  return points;
}

/** The ways, each between two places. `via` bends it; `bar` is its height where it crosses the sea. */
export const WAYS = [
  { from: 'hearth', to: 'moss', bar: -0.2, via: [[-70, 500], [-190, 410], [-280, 260]] },
  { from: 'moss', to: 'mill', bar: 0.4, via: [[-420, 260], [-540, 320]] },
  { from: 'hearth', to: 'gull', bar: -0.4, via: [[90, 500], [190, 380], [290, 260]] },
  { from: 'gull', to: 'whale', bar: 0.3, via: [[430, 250], [560, 350]] },
  { from: 'hearth', to: 'bell', bar: -1.1, via: [[20, 470], [-15, 300], [10, 160]] },
  { from: 'moss', to: 'bell', bar: -0.5, via: [[-250, 130], [-140, 70]] },
  { from: 'gull', to: 'bell', bar: -0.5, via: [[230, 120], [100, 60]] },
  { from: 'mill', to: 'rust', bar: -0.7, via: [[-700, 220], [-740, 60], [-690, -110], [-740, -230]] },
  { from: 'whale', to: 'red', bar: -0.7, via: [[740, 280], [790, 90], [730, -80], [780, -200]] },
  { from: 'bell', to: 'fern', bar: -0.3, via: [[-130, -60], [-240, -120]] },
  { from: 'fern', to: 'rust', bar: 0.5, via: [[-440, -230], [-580, -270]] },
  { from: 'bell', to: 'cinder', bar: -0.3, via: [[70, -50], [210, -90]] },
  { from: 'cinder', to: 'red', bar: 0.5, via: [[450, -200], [590, -230]] },
  { from: 'fern', to: 'skarnfoot', bar: -1.0, via: [[-220, -270], [-80, -400]] },
  { from: 'cinder', to: 'skarnfoot', bar: -1.0, via: [[260, -290], [160, -400]] },
  { from: 'rust', to: 'skarnfoot', bar: 0.8, via: [[-560, -430], [-400, -520], [-200, -490]] },
  { from: 'skarnfoot', to: 'skarn', bar: 1, via: mountainRoad() },
];

/** Hulls that only the ebb uncovers; each keeps a tide glass. */
export const WRECKS = [
  [-120, 330, 0.6], [470, 330, 2.1], [860, 180, 4.0], [-560, 90, 5.2], [190, -290, 1.2], [-180, -330, 3.3], [540, -40, 0.2], [-470, 560, 2.6],
];

export const START = { x: 34, z: 508, yaw: Math.PI };
export const CART_START = { x: 24, z: 494, yaw: Math.PI };

/** Landmarks are built at house scale and raised by this much, so they stand up from across the sea. */
export const LANDMARK_SCALE = 1.5;

export const beaconById = new Map(BEACONS.map((b) => [b.id, b]));
export const placeOf = (id) => {
  const b = beaconById.get(id);
  return b ? [b.x, b.z] : JUNCTIONS[id];
};
