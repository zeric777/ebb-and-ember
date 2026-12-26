// Draws one frame: two shadow maps, then the scene (sky, ground, props, grass, sea, glows) into a
// multisampled HDR target, then bloom and the final grade. It is told everything through `frame`.
import { WORLD } from '../config.js';
import { SHORE_SMALL } from '../world/shore.js';
import { COLOR_SIZE } from '../world/terrain.js';
import { bindMeshAttributes, createBuffer, createColorTarget, createProgram, createSceneTarget, createShadowTarget, createTexture, openContext, uploadMesh } from './gl.js';
import { createRandom, frustumPlanes, invert, lookAt, multiply, orthographic, perspective, sphereVisible } from './math.js';
import { MeshBuilder } from './mesh-builder.js';
import * as S from './shaders.js';

const CHUNK = 32;
const SECTOR = 256;
const GRASS = { blades: 90000, fields: [{ span: 48, ahead: 16, blades: 90000 }, { span: 150, ahead: 58, blades: 80000 }] };
const SHADOW = { size: 2048, near: 62, far: 330, depth: 900 };
const MAX_GLOWS = 5000;
const LAMPS = 10;

/** One grid of a chunk's corners plus a skirt, with index lists for three levels of detail. */
function createChunkGrid(gl) {
  const side = CHUNK + 1, vertices = [];
  for (let z = 0; z < side; z += 1) for (let x = 0; x < side; x += 1) vertices.push(x, z, 0);
  const skirtStart = vertices.length / 3;
  const rim = [];
  for (let i = 0; i < CHUNK; i += 1) rim.push([i, 0]);
  for (let i = 0; i < CHUNK; i += 1) rim.push([CHUNK, i]);
  for (let i = CHUNK; i > 0; i -= 1) rim.push([i, CHUNK]);
  for (let i = CHUNK; i > 0; i -= 1) rim.push([0, i]);
  rim.forEach(([x, z]) => vertices.push(x, z, 7));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  createBuffer(gl, new Float32Array(vertices));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const indices = [], levels = [];
  for (const step of [1, 2, 4]) {
    const start = indices.length;
    for (let z = 0; z < CHUNK; z += step) {
      for (let x = 0; x < CHUNK; x += step) {
        const a = z * side + x, b = a + step, c = a + step * side, d = c + step;
        indices.push(a, c, b, b, c, d);
      }
    }
    for (let i = 0; i < rim.length; i += step) {
      const j = (i + step) % rim.length;
      const top = (k) => rim[k][1] * side + rim[k][0];
      indices.push(top(i), top(j), skirtStart + i, top(j), skirtStart + j, skirtStart + i);
    }
    levels.push({ offset: start * 2, count: indices.length - start });
  }
  createBuffer(gl, new Uint16Array(indices), gl.ELEMENT_ARRAY_BUFFER);
  gl.bindVertexArray(null);
  return { vao, levels };
}

export function createRenderer(canvas, terrain, propModels, propItems) {
  const gl = openContext(canvas);
  const programs = {
    terrain: createProgram(gl, S.TERRAIN_VERTEX, S.TERRAIN_FRAGMENT),
    solid: createProgram(gl, S.SOLID_VERTEX, S.SOLID_FRAGMENT),
    terrainDepth: createProgram(gl, S.TERRAIN_DEPTH_VERTEX, S.DEPTH_FRAGMENT),
    solidDepth: createProgram(gl, S.SOLID_DEPTH_VERTEX, S.DEPTH_FRAGMENT),
    grass: createProgram(gl, S.GRASS_VERTEX, S.GRASS_FRAGMENT),
    water: createProgram(gl, S.WATER_VERTEX, S.WATER_FRAGMENT),
    sky: createProgram(gl, S.SKY_VERTEX, S.SKY_FRAGMENT),
    glow: createProgram(gl, S.GLOW_VERTEX, S.GLOW_FRAGMENT),
    beam: createProgram(gl, S.BEAM_VERTEX, S.BEAM_FRAGMENT),
    bloomDown: createProgram(gl, S.SCREEN_VERTEX, S.BLOOM_DOWN_FRAGMENT),
    bloomUp: createProgram(gl, S.SCREEN_VERTEX, S.BLOOM_UP_FRAGMENT),
    final: createProgram(gl, S.SCREEN_VERTEX, S.FINAL_FRAGMENT),
  };
  const heightMap = createTexture(gl, { width: terrain.size, height: terrain.size, internal: gl.R32F, format: gl.RED, type: gl.FLOAT, data: terrain.heights });
  const colorMap = createTexture(gl, { width: COLOR_SIZE, height: COLOR_SIZE, internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: terrain.colors, mipmap: true });
  const shadowNear = createShadowTarget(gl, SHADOW.size), shadowFar = createShadowTarget(gl, SHADOW.size);
  const grid = createChunkGrid(gl);

  const chunks = [];
  for (let z = 0; z < WORLD.cells; z += CHUNK) {
    for (let x = 0; x < WORLD.cells; x += CHUNK) {
      let low = 1e9, high = -1e9;
      for (let j = 0; j <= CHUNK; j += 2) for (let i = 0; i <= CHUNK; i += 2) {
        const h = terrain.heights[(z + j) * terrain.size + x + i];
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
      const half = (CHUNK * WORLD.cell) / 2;
      chunks.push({ x, z, cx: x * WORLD.cell - WORLD.size / 2 + half, cy: (low + high) / 2, cz: z * WORLD.cell - WORLD.size / 2 + half, radius: Math.hypot(half, half, (high - low) / 2 + 7), high });
    }
  }

  const quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  createBuffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const grassVao = gl.createVertexArray();
  gl.bindVertexArray(grassVao);
  const random = createRandom(5);
  createBuffer(gl, Float32Array.from({ length: GRASS.blades * 4 }, () => random()));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 1);
  createBuffer(gl, new Float32Array([-1, 0, 1, 0, -0.85, 0.38, 0.85, 0.38, -0.5, 0.74, 0.5, 0.74, 0, 1]));
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  const glowData = new Float32Array(MAX_GLOWS * 9);
  const glowVao = gl.createVertexArray();
  gl.bindVertexArray(glowVao);
  const glowBuffer = createBuffer(gl, glowData, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  [[0, 3, 0], [1, 4, 12], [2, 2, 28]].forEach(([i, size, offset]) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 36, offset);
  });
  gl.bindVertexArray(null);

  // Props are grouped by kind and by map sector, so whole groves are culled with one test.
  const meshes = new Map();
  const meshOf = (builder) => {
    if (!meshes.has(builder)) meshes.set(builder, uploadMesh(gl, builder));
    return meshes.get(builder);
  };
  const groups = new Map();
  for (const item of propItems) {
    const key = `${item.prop}:${Math.floor(item.x / SECTOR)}:${Math.floor(item.z / SECTOR)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const batches = [...groups.values()].map((items) => {
    const mesh = meshOf(propModels[items[0].prop]);
    const data = new Float32Array(items.length * 20);
    const center = [0, 1, 2].map((k) => items.reduce((sum, i) => sum + [i.x, i.y, i.z][k], 0) / items.length);
    let radius = 0;
    items.forEach((item, i) => {
      data.set(item.matrix, i * 20);
      data.set([...item.tint, item.sway], i * 20 + 16);
      radius = Math.max(radius, Math.hypot(item.x - center[0], item.y - center[1], item.z - center[2]) + item.radius);
    });
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    bindMeshAttributes(gl, mesh);
    createBuffer(gl, data);
    for (let k = 0; k < 5; k += 1) {
      gl.enableVertexAttribArray(3 + k);
      gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 80, k * 16);
      gl.vertexAttribDivisor(3 + k, 1);
    }
    gl.bindVertexArray(null);
    return { vao, count: mesh.count, instances: items.length, center, radius, small: ['bush', 'rock', 'reeds', ...SHORE_SMALL].includes(items[0].prop) };
  });

  const beamMesh = uploadMesh(gl, new MeshBuilder().tube(Array.from({ length: 13 }, (_, i) => [0, 0, i / 12]), (t) => 0.004 + t * 0.055, 20, '#ffffff'));

  let scene = null, resolved = null, bloom = [];
  let width = 0, height = 0;
  function resize(quality) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * quality;
    const w = Math.max(320, Math.round(window.innerWidth * ratio)), h = Math.max(200, Math.round(window.innerHeight * ratio));
    if (w === width && h === height) return;
    width = w;
    height = h;
    canvas.width = w;
    canvas.height = h;
    scene?.dispose();
    resolved?.dispose();
    bloom.forEach((b) => b.dispose());
    scene = createSceneTarget(gl, w, h);
    resolved = createColorTarget(gl, w, h);
    bloom = [1, 2, 3, 4, 5, 6].map((level) => createColorTarget(gl, Math.max(2, w >> level), Math.max(2, h >> level)));
  }

  function drawChunks(program, planes, eye, reach) {
    gl.bindVertexArray(grid.vao);
    for (const c of chunks) {
      if (!sphereVisible(planes, c.cx, c.cy, c.cz, c.radius)) continue;
      const d = Math.hypot(c.cx - eye[0], c.cz - eye[2]);
      if (d > reach || (c.high < -11 && d > 500)) continue;
      const level = grid.levels[d < 330 ? 0 : d < 820 ? 1 : 2];
      program.set('uChunk', [c.x, c.z]);
      gl.drawElements(gl.TRIANGLES, level.count, gl.UNSIGNED_SHORT, level.offset);
    }
  }

  function drawSolids(frame, planes, eye, reach, shadows = false) {
    for (const b of batches) {
      const d = Math.hypot(b.center[0] - eye[0], b.center[2] - eye[2]) - b.radius;
      if (d > (b.small ? Math.min(reach, 420) : reach) || !sphereVisible(planes, ...b.center, b.radius)) continue;
      gl.bindVertexArray(b.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.instances);
    }
    for (const s of frame.solids) {
      const m = s.matrix;
      if ((shadows && s.airy) || !sphereVisible(planes, m[12], m[13], m[14], s.radius ?? 6)) continue;
      const mesh = meshOf(s.builder);
      gl.bindVertexArray(mesh.vao);
      for (let k = 0; k < 4; k += 1) gl.vertexAttrib4f(3 + k, m[k * 4], m[k * 4 + 1], m[k * 4 + 2], m[k * 4 + 3]);
      const t = s.tint;
      gl.vertexAttrib4f(7, t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1, s.sway ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
  }

  function shadowMatrix(focus, light, half) {
    const view = lookAt([light[0] * SHADOW.depth * 0.5, light[1] * SHADOW.depth * 0.5, light[2] * SHADOW.depth * 0.5], [0, 0, 0]);
    // Snap the focus to whole texels so shadow edges hold still while the camera moves.
    const texel = (half * 2) / SHADOW.size;
    const x = view[0] * focus[0] + view[4] * focus[1] + view[8] * focus[2];
    const y = view[1] * focus[0] + view[5] * focus[1] + view[9] * focus[2];
    const z = view[2] * focus[0] + view[6] * focus[1] + view[10] * focus[2];
    view[12] -= Math.round(x / texel) * texel;
    view[13] -= Math.round(y / texel) * texel;
    view[14] -= z;
    return multiply(orthographic(half, 1, SHADOW.depth), view);
  }

  function drawShadow(target, matrix, frame, eye, wind) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.size, target.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const planes = frustumPlanes(matrix);
    programs.terrainDepth.use({ uViewProjection: matrix, uHeights: heightMap });
    drawChunks(programs.terrainDepth, planes, eye, 900);
    programs.solidDepth.use({ uViewProjection: matrix, uTime: frame.time, uWind: wind });
    drawSolids(frame, planes, eye, 900, true);
  }

  function screenPass(program, target, values) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, target ? target.width : width, target ? target.height : height);
    program.use(values);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function render(frame) {
    resize(frame.quality ?? 1);
    const { eye, target, fov } = frame.camera;
    const sky = frame.daylight;
    const projection = perspective(fov, width / height, 0.25, 5200);
    const viewProjection = multiply(projection, lookAt(eye, target));
    const planes = frustumPlanes(viewProjection);
    const wind = [frame.tide.windX, frame.tide.windZ];

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    const nearMatrix = shadowMatrix(frame.focus, sky.light, SHADOW.near), farMatrix = shadowMatrix(frame.focus, sky.light, SHADOW.far);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.6, 3);
    drawShadow(shadowNear, nearMatrix, frame, eye, wind);
    drawShadow(shadowFar, farMatrix, frame, eye, wind);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    const lamps = new Float32Array(LAMPS * 4);
    frame.lamps
      .map((l) => ({ l, d: Math.hypot(l[0] - frame.focus[0], l[1] - frame.focus[1], l[2] - frame.focus[2]) / Math.sqrt(l[3] + 0.01) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, LAMPS)
      .forEach(({ l }, i) => lamps.set(l, i * 4));
    const shared = {
      uViewProjection: viewProjection, uEye: eye, uSunDir: sky.light, uSunColor: sky.sun, uZenith: sky.zenith, uHorizon: sky.horizon, uGlowColor: sky.glow,
      uSkyLight: sky.sky, uGroundLight: sky.ground, uHaze: sky.haze, uNight: sky.night, uTime: frame.time, uSea: frame.tide.level, uWind: wind,
      uLamps: lamps, uLampColor: [1.0, 0.6, 0.29], uShadowNear: shadowNear.texture, uShadowFar: shadowFar.texture, uShadowNearMatrix: nearMatrix, uShadowFarMatrix: farMatrix,
      uHeights: heightMap, uColors: colorMap,
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    programs.solid.use(shared);
    drawSolids(frame, planes, eye, 2600);
    programs.terrain.use(shared);
    drawChunks(programs.terrain, planes, eye, 4000);
    // Two fields share the same blades: one thick round the lens, one thin and wide out to the trees.
    gl.bindVertexArray(grassVao);
    for (const field of GRASS.fields) {
      const { yaw } = frame.camera;
      programs.grass.use({ ...shared, uSpan: field.span, uCenter: [eye[0] + Math.sin(yaw) * field.ahead, eye[2] + Math.cos(yaw) * field.ahead], uWalker: frame.focus });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 7, field.blades);
    }

    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    programs.sky.use({ ...shared, uInverse: invert(viewProjection), uDisc: sky.disc, uMoonDir: sky.moon });
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(true);
    programs.water.use(shared);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(false);

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    programs.beam.use(shared);
    gl.bindVertexArray(beamMesh.vao);
    for (const beam of frame.beams) {
      programs.beam.set('uModel', beam.matrix);
      programs.beam.set('uTint', beam.color);
      programs.beam.set('uStrength', beam.strength);
      gl.drawArrays(gl.TRIANGLES, 0, beamMesh.count);
    }
    const count = Math.min(MAX_GLOWS, frame.glows.length);
    for (let i = 0; i < count; i += 1) glowData.set(frame.glows[i], i * 9);
    gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, glowData, 0, count * 9);
    programs.glow.use({ uViewProjection: viewProjection, uPixels: height / Math.tan(fov / 2) / 2 });
    gl.bindVertexArray(glowVao);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved.framebuffer);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    let source = resolved;
    bloom.forEach((b, i) => {
      screenPass(programs.bloomDown, b, { uSource: source.texture, uTexel: [0.5 / source.width, 0.5 / source.height], uThreshold: i === 0 ? 1.15 + (1 - sky.night) * 1.5 : 0 });
      source = b;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = bloom.length - 1; i > 0; i -= 1) screenPass(programs.bloomUp, bloom[i - 1], { uSource: bloom[i].texture, uTexel: [1 / bloom[i].width, 1 / bloom[i].height] });
    gl.disable(gl.BLEND);
    screenPass(programs.final, null, { uScene: resolved.texture, uBloom: bloom[0].texture, uExposure: sky.exposure, uFade: frame.fade ?? 1 });
    return viewProjection;
  }

  return { render };
}
