// Counts triangles and finds broken vertices in every model, and how many props the scatter plants.
import { createClouds } from '../game/src/world/clouds.js';
import { LANDMARK_MODELS } from '../game/src/world/landmarks.js';
import { PROP_MODELS, scatterProps } from '../game/src/world/props.js';
import { scatterShore, SHORE_MODELS } from '../game/src/world/shore.js';
import { createTerrain } from '../game/src/world/terrain.js';

const report = (name, b) => console.log(name.padEnd(12), b.data.length / 30, 'triangles', b.data.some((v) => !Number.isFinite(v)) ? 'BROKEN' : '');
for (const [name, build] of Object.entries(LANDMARK_MODELS)) report(name, build().still);
for (const [name, b] of Object.entries({ ...PROP_MODELS, ...SHORE_MODELS })) report(name, b);
[...new Set(createClouds().clouds.map((c) => c.model))].forEach((b, i) => report(`cloud ${i + 1}`, b));
const terrain = createTerrain();
const { items, walls } = scatterProps(terrain), shore = scatterShore(terrain);
const count = {};
for (const i of [...items, ...shore.items]) count[i.prop] = (count[i.prop] ?? 0) + 1;
console.log(count, 'walls', walls.length);
