// Every shader in the game. SHARED holds the light, haze and sky that all of them agree on, which is
// what keeps a tower two kilometres off sitting in the same air as the grass at your feet.

const SHARED = `
uniform vec3 uEye, uSunDir, uSunColor, uZenith, uHorizon, uGlowColor, uSkyLight, uGroundLight;
uniform float uHaze, uNight, uTime, uSea;
uniform vec2 uWind;
uniform vec4 uLamps[10];
uniform vec3 uLampColor;

float hash(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }

/** The sky without its clouds or discs: also the colour far things fade into. */
vec3 skyBase(vec3 d) {
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-up * 3.6));
  float toSun = max(dot(d, uSunDir), 0.0);
  c += uGlowColor * (pow(toSun, 6.0) * 0.35 + pow(toSun, 40.0) * 0.5) * exp(-up * 2.0);
  return c;
}
vec3 haze(vec3 color, vec3 p) {
  vec3 ray = p - uEye;
  float d = length(ray);
  float low = exp(-max(p.y, 0.0) / 190.0);
  float amount = 1.0 - exp(-pow(d * uHaze * mix(0.62, 1.0, low), 1.35));
  ray.y = max(ray.y, 0.0) * 0.4;
  return mix(color, skyBase(normalize(ray)), amount);
}
`;

const LIGHTING = `
uniform sampler2DShadow uShadowNear, uShadowFar;
uniform mat4 uShadowNearMatrix, uShadowFarMatrix;

float shadowTap(sampler2DShadow map, vec3 s, float texel) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = (vec2(i & 1, i >> 1) - 0.5) * 1.6;
    sum += texture(map, vec3(s.xy + o * texel, s.z));
  }
  return sum * 0.25;
}
float sunlight(vec3 p, vec3 n) {
  vec3 q = p + n * 0.12;
  vec3 a = (uShadowNearMatrix * vec4(q, 1.0)).xyz * 0.5 + 0.5;
  if (all(greaterThan(a.xy, vec2(0.02))) && all(lessThan(a.xy, vec2(0.98)))) return shadowTap(uShadowNear, a - vec3(0, 0, 0.0009), 1.0 / 2048.0);
  q = p + n * 1.5;
  vec3 b = (uShadowFarMatrix * vec4(q, 1.0)).xyz * 0.5 + 0.5;
  vec2 edge = smoothstep(vec2(0.5), vec2(0.42), abs(b.xy - 0.5));
  if (edge.x * edge.y <= 0.0) return 1.0;
  return mix(1.0, shadowTap(uShadowFar, b - vec3(0, 0, 0.0016), 1.0 / 2048.0), edge.x * edge.y);
}
vec3 shade(vec3 albedo, vec3 n, vec3 p, float wrap) {
  float facing = clamp((dot(n, uSunDir) + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 light = uSunColor * facing * (facing > 0.0 ? sunlight(p, n) : 0.0);
  light += mix(uGroundLight, uSkyLight, n.y * 0.5 + 0.5);
  // Warm light bounced off the ground opposite the sun keeps shaded faces from going flat.
  light += uSunColor * 0.07 * max(dot(n, normalize(vec3(-uSunDir.x, 0.35, -uSunDir.z))), 0.0);
  for (int i = 0; i < 10; i++) {
    vec3 to = uLamps[i].xyz - p;
    float d2 = dot(to, to);
    float strength = uLamps[i].w / (1.0 + d2 * 0.045);
    light += uLampColor * strength * (0.35 + 0.65 * max(dot(n, to / sqrt(d2 + 0.01)), 0.0));
  }
  return albedo * light;
}
`;

const HEIGHT = `
uniform sampler2D uHeights;
const float HALF_WORLD = 1280.0;
const float CELL = 4.0;
float groundAt(vec2 xz) { return textureLod(uHeights, ((xz + HALF_WORLD) / CELL + 0.5) / 641.0, 0.0).r; }
`;

export const TERRAIN_VERTEX = `
layout(location=0) in vec3 aGrid;
uniform mat4 uViewProjection;
uniform vec2 uChunk;
${HEIGHT}
out vec3 vWorld;
void main() {
  ivec2 cell = ivec2(uChunk) + ivec2(aGrid.xy);
  float h = texelFetch(uHeights, cell, 0).r;
  vWorld = vec3(vec2(cell) * CELL - HALF_WORLD, h - aGrid.z).xzy;
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`;

export const TERRAIN_FRAGMENT = `
in vec3 vWorld;
out vec4 color;
uniform sampler2D uColors;
${SHARED}${LIGHTING}${HEIGHT}
void main() {
  vec3 facet = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (facet.y < 0.0) facet = -facet;
  float e = 5.0;
  vec3 smoothed = normalize(vec3(groundAt(vWorld.xz - vec2(e, 0)) - groundAt(vWorld.xz + vec2(e, 0)), 2.0 * e, groundAt(vWorld.xz - vec2(0, e)) - groundAt(vWorld.xz + vec2(0, e))));
  float far = smoothstep(60.0, 420.0, distance(vWorld, uEye));
  vec3 n = normalize(mix(facet, smoothed, mix(0.45, 0.2, far)));
  vec3 albedo = linear(texture(uColors, vWorld.xz / 2560.0 + 0.5).rgb);
  float grain = vnoise(vWorld.xz * 1.7) * 0.5 + vnoise(vWorld.xz * 0.31) * 0.5;
  albedo *= mix(0.84 + grain * 0.32, 1.0, far);
  // Grit, pebbles and wind ripples underfoot, fading out before they could shimmer.
  float near = 1.0 - smoothstep(14.0, 70.0, distance(vWorld, uEye));
  if (near > 0.0) {
    float grit = vnoise(vWorld.xz * 9.0) * 0.6 + vnoise(vWorld.xz * 23.0) * 0.4;
    float pebble = smoothstep(0.79, 0.86, vnoise(vWorld.xz * 4.3 + 11.0));
    float phase = (vWorld.x * 0.7 + vWorld.z * 1.9) * 3.2 + vnoise(vWorld.xz * 0.8) * 5.0, combed = smoothstep(3.2, 1.6, vWorld.y) * near;
    albedo *= 1.0 + near * (grit - 0.5) * 0.36 + sin(phase) * combed * 0.06;
    n = normalize(n - vec3(0.7, 0.0, 1.9) * cos(phase) * combed * 0.07);
    albedo = mix(albedo, albedo * 0.62 + 0.03, pebble * near * 0.7);
  }
  float wet = smoothstep(uSea + 0.75, uSea + 0.1, vWorld.y);
  albedo *= 1.0 - wet * 0.34;
  vec3 lit = shade(albedo, n, vWorld, 0.12);
  float under = smoothstep(uSea, uSea - 5.0, vWorld.y);
  float web = pow(1.0 - abs(vnoise(vWorld.xz * 0.5 + uTime * 0.35) - vnoise(vWorld.xz * 0.5 - uTime * 0.3 + 7.0)), 10.0);
  lit += albedo * uSunColor * web * step(vWorld.y, uSea) * (1.0 - under) * 0.5;
  vec3 v = normalize(uEye - vWorld);
  // The strip the last wave ran over shines: wet sand gives back a little of the sky.
  if (wet > 0.0 && vWorld.y > uSea) lit = mix(lit, skyBase(reflect(-v, smoothed)), wet * (0.05 + 0.5 * pow(1.0 - max(dot(smoothed, v), 0.0), 3.0)));
  // Pools the ebb forgot: still water in the hollows of the bank, holding the sky.
  float shelf = smoothstep(1.5, 1.0, vWorld.y) * smoothstep(uSea + 0.03, uSea + 0.2, vWorld.y) * smoothstep(0.975, 0.99, smoothed.y);
  if (shelf > 0.0) {
    float hollow = vnoise(vWorld.xz * 0.13 + 3.0) * 0.68 + vnoise(vWorld.xz * 0.41) * 0.28 + vnoise(vWorld.xz * 1.9) * 0.04;
    shelf *= 1.0 - 0.75 * smoothstep(110.0, 320.0, distance(vWorld, uEye));
    float pool = smoothstep(0.638, 0.648, hollow) * shelf;
    lit *= 1.0 - smoothstep(0.57, 0.638, hollow) * shelf * 0.3;
    vec2 stir = vec2(vnoise(vWorld.xz * 2.3 + uTime * 0.5), vnoise(vWorld.xz * 2.3 - uTime * 0.4 + 5.0)) - 0.5;
    vec3 up = normalize(vec3(stir.x * 0.03, 1.0, stir.y * 0.03));
    vec3 r = reflect(-v, up);
    r.y = abs(r.y);
    float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(up, v), 0.0), 4.0);
    float brim = smoothstep(0.648, 0.71, hollow);
    vec3 bed = mix(lit, (uSkyLight * 0.6 + uSunColor * 0.2) * vec3(0.34, 0.5, 0.47), 0.65);
    vec3 still = mix(bed * mix(vec3(0.95, 1.0, 0.98), vec3(0.5, 0.95, 0.95), brim), skyBase(r), clamp(0.3 + fresnel, 0.0, 0.92));
    still += uSunColor * pow(max(dot(r, uSunDir), 0.0), 260.0) * 2.0;
    lit = mix(lit, still, pool);
  }
  color = vec4(haze(lit, vWorld), 1.0);
}`;

const INSTANCE = `
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
layout(location=3) in vec4 aM0;
layout(location=4) in vec4 aM1;
layout(location=5) in vec4 aM2;
layout(location=6) in vec4 aM3;
layout(location=7) in vec4 aTint;
uniform mat4 uViewProjection;
`;
const SWAY = `
  float bend = aTint.w * max(aPosition.y, 0.0) * max(aPosition.y, 0.0) * 0.2;
  world.xz += uWind * bend * (0.6 + 0.5 * sin(uTime * 1.9 + world.x * 0.21 + world.z * 0.17));
`;

export const SOLID_VERTEX = `${INSTANCE}
uniform float uTime;
uniform vec2 uWind;
out vec3 vWorld, vNormal;
out vec4 vColor;
void main() {
  mat4 m = mat4(aM0, aM1, aM2, aM3);
  vec4 world = m * vec4(aPosition, 1.0);${SWAY}
  vWorld = world.xyz;
  vNormal = mat3(m) * aNormal;
  vColor = vec4(aColor.rgb * aTint.rgb, aColor.a);
  gl_Position = uViewProjection * world;
}`;

export const SOLID_FRAGMENT = `
in vec3 vWorld, vNormal;
in vec4 vColor;
out vec4 color;
${SHARED}${LIGHTING}
void main() {
  vec3 n = normalize(vNormal);
  if (dot(n, uEye - vWorld) < 0.0) n = -n;
  vec3 albedo = linear(vColor.rgb);
  if (vColor.a < -0.5) {
    // Cloud: light soaks round it, the crown takes the sky and the hem the colour of the horizon.
    float facing = dot(n, uSunDir) * 0.5 + 0.5;
    float through = pow(max(dot(normalize(vWorld - uEye), uSunDir), 0.0), 6.0);
    vec3 puff = uSunColor * (0.1 + 0.44 * facing * facing + 0.25 * through) + mix(uHorizon * 0.62, uSkyLight * 1.15, n.y * 0.5 + 0.5);
    color = vec4(haze(puff * albedo, vWorld), 1.0);
    return;
  }
  vec3 lit = shade(albedo, n, vWorld, 0.25);
  float rim = pow(1.0 - max(dot(n, normalize(uEye - vWorld)), 0.0), 3.0);
  lit += albedo * uSkyLight * rim * 0.55;
  lit += albedo * vColor.a * mix(0.25, 3.2, uNight);
  color = vec4(haze(lit, vWorld), 1.0);
}`;

export const TERRAIN_DEPTH_VERTEX = TERRAIN_VERTEX;
export const SOLID_DEPTH_VERTEX = `${INSTANCE}
uniform float uTime;
uniform vec2 uWind;
void main() {
  vec4 world = mat4(aM0, aM1, aM2, aM3) * vec4(aPosition, 1.0);${SWAY}
  gl_Position = uViewProjection * world;
}`;
export const DEPTH_FRAGMENT = 'void main() {}';

export const GRASS_VERTEX = `
layout(location=0) in vec4 aSeed;
layout(location=1) in vec2 aBlade;
uniform mat4 uViewProjection;
uniform sampler2D uColors;
uniform float uSpan;
uniform vec2 uCenter;
uniform vec3 uWalker;
${SHARED}${HEIGHT}
out vec3 vWorld, vTint;
out float vTip;
void main() {
  vec2 xz = mod(aSeed.xy * uSpan - uCenter, uSpan) - uSpan * 0.5 + uCenter;
  vec4 ground = textureLod(uColors, xz / 2560.0 + 0.5, 0.0);
  float d = distance(xz, uCenter) / (uSpan * 0.5);
  float tall = (0.2 + aSeed.z * 0.4) * smoothstep(0.6, 2.4, distance(xz, uEye.xz)) * smoothstep(0.25, 0.7, ground.a - aSeed.w * 0.22) * (1.0 - smoothstep(0.72, 1.0, d));
  float a = aSeed.w * 6.283;
  vec3 p = vec3(xz.x, groundAt(xz) - 0.05, xz.y);
  // Blades are fine at your feet and broaden with distance, so far meadows stay full, not noisy.
  float tuft = vnoise(xz * 0.35 + 40.0);
  tall *= 0.65 + tuft * 0.75;
  float breadth = 0.016 + distance(xz, uEye.xz) * 0.0017;
  float pick = fract(aSeed.x * 91.7 + aSeed.y * 37.3);
  bool bloom = pick > 1.0 - 0.035 * smoothstep(0.5, 0.75, vnoise(xz * 0.09 + 9.0));
  if (bloom) {
    tall *= 1.25;
    breadth = aBlade.y > 0.6 && aBlade.y < 0.9 ? breadth + 0.045 + min(distance(xz, uEye.xz) * 0.005, 0.1) : breadth * 0.7;
  }
  p.xz += vec2(sin(a), cos(a)) * aBlade.x * breadth;
  float gust = 0.35 + 0.65 * vnoise(xz * 0.07 - uWind * uTime * 0.5);
  vec2 away = xz - uWalker.xz;
  float near = 1.0 - smoothstep(0.2, 1.3, length(away));
  float curve = aBlade.y * aBlade.y;
  p.xz += (uWind * gust * 0.5 + vec2(sin(a * 3.0), cos(a * 5.0)) * 0.42) * curve * tall + away * near * curve * 0.7;
  p.y += aBlade.y * tall * (1.0 - near * 0.5);
  vWorld = p;
  vTip = aBlade.y;
  vTint = linear(ground.rgb) * (0.8 + aSeed.z * 0.4) * mix(vec3(0.9, 1.0, 0.85), vec3(1.2, 1.08, 0.8), tuft);
  if (bloom && aBlade.y > 0.5) vTint = pick > 0.99 ? vec3(0.75, 0.68, 0.6) : pick > 0.98 ? vec3(0.75, 0.42, 0.05) : vec3(0.62, 0.2, 0.32);
  gl_Position = tall < 0.05 ? vec4(2.0, 2.0, 2.0, 1.0) : uViewProjection * vec4(p, 1.0);
}`;

export const GRASS_FRAGMENT = `
in vec3 vWorld, vTint;
in float vTip;
out vec4 color;
${SHARED}${LIGHTING}
void main() {
  vec3 lit = shade(vTint * mix(0.72, 1.45, vTip), vec3(0, 1, 0), vWorld, 0.35);
  float through = pow(max(dot(normalize(vWorld - uEye), uSunDir), 0.0), 4.0);
  lit += vTint * uSunColor * through * vTip * 0.5;
  color = vec4(haze(lit, vWorld), 1.0);
}`;

export const WATER_VERTEX = `
layout(location=0) in vec2 aCorner;
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform float uSea;
out vec3 vWorld;
void main() {
  vWorld = vec3(aCorner.x * 5200.0 + uEye.x, uSea, aCorner.y * 5200.0 + uEye.z);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`;

export const WATER_FRAGMENT = `
in vec3 vWorld;
out vec4 color;
${SHARED}${LIGHTING}${HEIGHT}
vec2 waves(vec2 p, float t) {
  vec2 g = vec2(0.0);
  vec2 dir = normalize(uWind + vec2(0.001));
  float frequency = 0.11, amplitude = 0.05;
  for (int i = 0; i < 5; i++) {
    float phase = dot(p, dir) * frequency + t * sqrt(frequency * 9.8) + vnoise(p * frequency * 0.6) * 3.0;
    g += dir * cos(phase) * amplitude;
    frequency *= 1.9;
    amplitude *= 0.82;
    dir = mat2(0.62, 0.78, -0.78, 0.62) * dir;
  }
  return g;
}
void main() {
  vec3 toEye = uEye - vWorld;
  float far = length(toEye);
  vec3 v = toEye / far;
  bool open = any(greaterThan(abs(vWorld.xz), vec2(1270.0)));
  float ground = open ? -14.0 : groundAt(vWorld.xz);
  float depth = max(uSea - ground, 0.0);
  float calm = exp(-far / 520.0);
  vec2 g = waves(vWorld.xz, uTime) * mix(0.35, 1.0, calm) * mix(0.35, 1.0, smoothstep(0.0, 3.0, depth));
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  vec3 daylight = uSkyLight + uSunColor * 0.45;
  vec3 shallow = vec3(0.10, 0.50, 0.46), deep = vec3(0.012, 0.115, 0.19);
  vec3 body = mix(shallow, deep, 1.0 - exp(-depth * 0.26)) * daylight;
  float lit = far < 340.0 ? sunlight(vWorld, vec3(0, 1, 0)) : 1.0;
  body *= mix(0.72, 1.0, lit);
  vec3 c = mix(body, skyBase(r), fresnel * 0.82);
  vec3 h = normalize(v + uSunDir);
  float spark = pow(max(dot(n, h), 0.0), 340.0) * 9.0 + pow(max(dot(n, h), 0.0), 40.0) * 0.22;
  c += uSunColor * spark * lit;
  // Two lines of foam that breathe in and out along every shore and sandbank.
  float ragged = vnoise(vWorld.xz * 0.55 + uTime * 0.12) * 0.75 + vnoise(vWorld.xz * 2.1 - uTime * 0.2) * 0.4;
  float swash = sin(depth * 4.4 - uTime * 0.95 + ragged * 2.4) * 0.5 + 0.5;
  float lace = vnoise(vWorld.xz * 5.5 - uTime * 0.15);
  float foam = smoothstep(0.3, 0.04, depth + (ragged - 0.5) * 0.2 + lace * 0.09) * 0.85;
  foam += smoothstep(0.72, 0.98, swash) * smoothstep(1.7, 0.1, depth) * 0.6 * smoothstep(0.3, 0.7, ragged) * (0.55 + lace * 0.6);
  float crest = smoothstep(0.86, 1.05, vnoise(vWorld.xz * vec2(0.16, 0.37) + uWind * uTime * -0.5) * vnoise(vWorld.xz * 0.6 + uTime * 0.2) * 1.5);
  foam += crest * 0.35 * calm * smoothstep(3.0, 7.0, depth);
  foam *= mix(0.45, 1.0, exp(-far / 900.0));
  c = mix(c, vec3(0.92, 0.97, 0.98) * daylight * mix(0.7, 1.0, lit), clamp(foam, 0.0, 1.0));
  for (int i = 0; i < 10; i++) {
    vec3 to = uLamps[i].xyz - vWorld;
    float s = pow(max(dot(r, normalize(to)), 0.0), 60.0) * uLamps[i].w;
    c += uLampColor * s * 1.2 / (1.0 + dot(to, to) * 0.002);
  }
  float alpha = clamp(1.0 - exp(-depth * 0.75), 0.0, 1.0);
  // The last film of each wave thins to nothing on the sand instead of ending in a cut edge.
  alpha = max(max(alpha * 0.96, foam * smoothstep(0.0, 0.11, depth)), fresnel * smoothstep(0.0, 0.4, depth));
  color = vec4(haze(c, vWorld), alpha);
}`;

export const SKY_VERTEX = `
layout(location=0) in vec2 aCorner;
uniform mat4 uInverse;
out vec3 vRay;
void main() {
  vec4 a = uInverse * vec4(aCorner, 1.0, 1.0), b = uInverse * vec4(aCorner, -1.0, 1.0);
  vRay = a.xyz / a.w - b.xyz / b.w;
  gl_Position = vec4(aCorner, 1.0, 1.0);
}`;

export const SKY_FRAGMENT = `
in vec3 vRay;
out vec4 color;
uniform vec3 uDisc, uMoonDir;
${SHARED}
float cloudFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += vnoise(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vRay);
  vec3 c = skyBase(d);
  float sun = dot(d, uDisc);
  c += uSunColor * (smoothstep(0.99925, 0.9996, sun) * 5.0 * (1.0 - uNight) + pow(max(sun, 0.0), 700.0) * 0.5);
  float moon = dot(d, uMoonDir);
  c += vec3(0.9, 0.95, 1.0) * smoothstep(0.99945, 0.9997, moon) * uNight * 1.6 + vec3(0.3, 0.4, 0.6) * pow(max(moon, 0.0), 220.0) * uNight * 0.5;
  if (uNight > 0.3 && d.y > 0.0) {
    vec2 cell = d.xz / (1.0 + d.y) * 150.0;
    vec2 id = floor(cell);
    float star = step(0.976, hash(id)) * smoothstep(0.34, 0.0, length(fract(cell) - 0.5)) * smoothstep(0.3, 0.9, uNight);
    c += vec3(0.85, 0.92, 1.0) * star * uNight * (0.6 + 0.4 * sin(uTime * 2.0 + hash(id + 9.0) * 40.0)) * smoothstep(0.02, 0.3, d.y);
  }
  if (d.y > 0.015) {
    vec2 p = d.xz / (d.y + 0.11) * 0.85 + uWind * uTime * 0.004;
    float body = cloudFbm(p);
    float cover = smoothstep(0.5, 0.74, body);
    float thick = smoothstep(0.5, 0.9, cloudFbm(p + uSunDir.xz * 0.16));
    vec3 lit = uSunColor * 0.42 + uSkyLight * 0.9 + uGlowColor * 0.35;
    vec3 shadow = uSkyLight * 0.75 + uHorizon * 0.32;
    c = mix(c, mix(lit, shadow, thick), cover * 0.5 * smoothstep(0.015, 0.16, d.y));
  }
  color = vec4(c, 1.0);
}`;

export const GLOW_VERTEX = `
layout(location=0) in vec3 aCenter;
layout(location=1) in vec4 aColor;
layout(location=2) in vec2 aShape;
uniform mat4 uViewProjection;
uniform float uPixels;
out vec4 vColor;
out float vSolid;
void main() {
  gl_Position = uViewProjection * vec4(aCenter, 1.0);
  gl_PointSize = clamp(aShape.x * uPixels / gl_Position.w, 1.5, 420.0);
  vColor = aColor;
  vSolid = aShape.y;
}`;

/** Premultiplied output: a glow adds light (alpha 0), a puff of foam or smoke covers (alpha 1). */
export const GLOW_FRAGMENT = `
in vec4 vColor;
in float vSolid;
out vec4 color;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float inside = clamp(1.0 - r, 0.0, 1.0);
  if (inside <= 0.0) discard;
  float soft = inside * inside;
  float glow = soft * 0.42 + soft * soft * soft * inside * 2.4;
  float a = mix(glow, smoothstep(1.0, 0.35, r), vSolid) * vColor.a;
  color = vec4(vColor.rgb * a, a * vSolid);
}`;

export const BEAM_VERTEX = `
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
uniform mat4 uViewProjection, uModel;
out vec3 vWorld, vNormal;
out float vAlong;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vAlong = aPosition.z;
  gl_Position = uViewProjection * world;
}`;

export const BEAM_FRAGMENT = `
in vec3 vWorld, vNormal;
in float vAlong;
out vec4 color;
uniform vec3 uEye, uTint;
uniform float uStrength;
void main() {
  float face = abs(dot(normalize(vNormal), normalize(uEye - vWorld)));
  float a = pow(face, 1.6) * pow(clamp(1.0 - vAlong, 0.0001, 1.0), 1.5) * uStrength;
  color = vec4(uTint * a, 0.0);
}`;

export const SCREEN_VERTEX = `
layout(location=0) in vec2 aCorner;
out vec2 vUv;
void main() { vUv = aCorner * 0.5 + 0.5; gl_Position = vec4(aCorner, 0.0, 1.0); }`;

export const BLOOM_DOWN_FRAGMENT = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uThreshold;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += min(texture(uSource, vUv + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * uTexel).rgb, vec3(24.0));
  c *= 0.25;
  float peak = max(c.r, max(c.g, c.b));
  color = vec4(c * max(peak - uThreshold, 0.0) / max(peak, 0.0001), 1.0);
}`;

export const BLOOM_UP_FRAGMENT = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uSource;
uniform vec2 uTexel;
void main() {
  vec3 c = texture(uSource, vUv).rgb * 4.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = (vec2(i & 1, i >> 1) * 2.0 - 1.0) * uTexel;
    c += texture(uSource, vUv + o).rgb + texture(uSource, vUv + vec2(o.x, 0.0) * 1.6).rgb * 2.0 * 0.5 + texture(uSource, vUv + vec2(0.0, o.y) * 1.6).rgb;
  }
  color = vec4(c / 16.0, 1.0);
}`;

export const FINAL_FRAGMENT = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uScene, uBloom;
uniform float uExposure, uFade;
vec3 filmic(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 c = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * 0.4;
  c = filmic(c * uExposure);
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(grey), c, 1.14);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q) * 0.42;
  c = pow(max(c, 0.0), vec3(1.0 / 2.2)) * uFade;
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5);
  color = vec4(c + (dither - 0.5) / 255.0, 1.0);
}`;
