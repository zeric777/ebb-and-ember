// Counts triangles and finds broken vertices in every model, and how many props the scatter plants.
import { LANDMARK_MODELS } from '../game/src/world/landmarks.js';
import { PROP_MODELS, scatterProps } from '../game/src/world/props.js';
import { createTerrain } from '../game/src/world/terrain.js';

const report = (name, b) => console.log(name.padEnd(12), b.data.length / 30, 'triangles', b.data.some((v) => !Number.isFinite(v)) ? 'BROKEN' : '');
for (const [name, build] of Object.entries(LANDMARK_MODELS)) report(name, build().still);
for (const [name, b] of Object.entries(PROP_MODELS)) report(name, b);
const { items, walls } = scatterProps(createTerrain());
const count = {};
for (const i of items) count[i.prop] = (count[i.prop] ?? 0) + 1;
console.log(count, 'walls', walls.length);
