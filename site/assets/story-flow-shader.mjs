// Adapted from Claude Wrapped 2026 by tipsai under the MIT license.
// License: LICENSE-claude-wrapped.txt. Globe and map textures are unused here.
// GLSL for the backgrounds. Every scene computes a scalar "heat" field; the field is
// mapped through a 5-stop palette. That is the trick behind Spotify 2026's look:
// blurred shapes whose colour depends on their intensity (indigo rim → lime core).

export const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2  uRes;       // canvas size, px
uniform float uClock;     // global seconds (grain)
uniform vec3  uBg;
uniform float uBeat;      // 0..1 pulse from the music
uniform vec2  uPointer;   // smoothed pointer in scene space
uniform float uPointerAmt;// 0..1 pointer glow strength
uniform vec3  uRipple;    // xy: ripple origin in scene space, z: age in seconds (<0 inactive)

// Two layers: A is the one leaving, B the one arriving; uMix crossfades them, so
// there is never a hard edge between stories. Each layer drifts a little while it
// fades (uShift*), which gives the change a direction.
uniform int   uSceneA, uSceneB;
uniform vec3  uPalA[5], uPalB[5];
uniform float uTimeA, uTimeB;      // seconds since each layer was created
uniform float uAmountA, uAmountB;  // 0..1 how much of the shape is on screen
uniform vec4  uParamsA, uParamsB;  // scene-specific
uniform float uShiftA, uShiftB;    // vertical drift, in screen heights
uniform float uMix;
uniform float uFxA, uFxB;          // grain + vignette strength (0 on the flat start screen)

// the scene functions read the layer being rendered through these
vec4  uParams;
float uAmount;

#define PI 3.14159265

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

vec3 palette(float h, vec3 pal[5]) {
  h = clamp(h, 0.0, 1.0) * 4.0;
  vec3 c = mix(pal[0], pal[1], clamp(h, 0.0, 1.0));
  c = mix(c, pal[2], clamp(h - 1.0, 0.0, 1.0));
  c = mix(c, pal[3], clamp(h - 2.0, 0.0, 1.0));
  c = mix(c, pal[4], clamp(h - 3.0, 0.0, 1.0));
  return c;
}

// ---- scenes: return heat 0..1 ------------------------------------------------

// Sound-wave arcs radiating up and down from the centre (intro / outro / age).
// params.x controls how far the arcs reach.
float sceneArcs(vec2 p, float t) {
  float spread = uParams.x > 0.0 ? uParams.x : 1.0;  // how far the arcs reach
  // mirror top and bottom; squash x so the arcs are wide and flat like the original
  vec2 q = vec2(p.x * 1.15, abs(p.y));
  float r = length(q);
  float ang = abs(atan(q.x, q.y));                     // 0 = straight up / down
  float taper = max(cos(min(ang * 2.5, PI * 0.5)), 0.0); // crescents: thick on the axis, pointed ends
  float heat = 0.0;
  for (int k = 0; k < 6; k++) {
    float phase = fract(float(k) / 6.0 + t * 0.055);   // each arc travels outwards
    float rad = mix(0.1, 0.72 * spread, phase);
    float w = mix(0.012, 0.048, phase) * pow(taper, 0.45) + 0.002;
    float band = exp(-pow((r - rad) / w, 2.0));
    float life = smoothstep(0.0, 0.22, phase) * (1.0 - smoothstep(0.8, 1.0, phase));
    heat += band * life * mix(0.55, 1.3, phase) * pow(taper, 1.3);
  }
  heat = min(heat, 1.0) * (0.9 + 0.18 * uBeat);
  // keep the middle clear: text sits there, the arcs appear from behind it
  heat *= smoothstep(0.1, 0.34, r);
  return heat;
}

// Viscous blobs creeping in from two corners (minutes, "kept a tally").
float sceneBlobs(vec2 p, float t) {
  vec2 w = p + 0.12 * vec2(fbm(p * 2.2 + t * 0.08), fbm(p * 2.2 - t * 0.07 + 9.0)) - 0.06;
  float f = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 a = vec2(-0.42 + 0.14 * sin(t * 0.21 + fi * 1.7), 0.5 - 0.05 * fi + 0.05 * cos(t * 0.17 + fi));
    vec2 b = vec2(0.42 - 0.14 * sin(t * 0.19 + fi * 2.3), -0.5 + 0.05 * fi - 0.05 * cos(t * 0.23 + fi));
    a.x *= uRes.x / uRes.y * 1.6; b.x *= uRes.x / uRes.y * 1.6;
    f += 0.012 / (dot(w - a, w - a) + 0.004);
    f += 0.012 / (dot(w - b, w - b) + 0.004);
  }
  float edge = smoothstep(0.55, 1.6, f);
  float core = smoothstep(1.4, 4.5, f);
  return edge * 0.62 + core * 0.38;
}

// A thick rainbow ribbon sweeping through two corners (genres).
float sceneRibbon(vec2 p, float t) {
  float h = 0.0;
  vec2 c1 = vec2(-0.62 + 0.04 * sin(t * 0.3), 0.86);
  float d1 = abs(length(p - c1) - 0.55 - 0.02 * sin(t * 0.5 + p.x * 4.0));
  h += exp(-pow(d1 / 0.075, 2.0));
  vec2 c2 = vec2(0.66 - 0.04 * sin(t * 0.27), -0.9);
  float d2 = abs(length(p - c2) - 0.58 - 0.02 * sin(t * 0.45 + p.y * 3.0));
  h += exp(-pow(d2 / 0.08, 2.0));
  return h * (0.85 + 0.15 * noise(p * 6.0 + t));
}

// Neon stadium portal (one-way ticket).
float scenePortal(vec2 p, float t) {
  // a neon stadium-shaped ring; dark inside so the text reads, glow spills outwards
  vec2 b = vec2(0.055, 0.2) * (0.9 + 0.1 * uAmount);
  vec2 q = abs(p - vec2(0.0, 0.02)) - b;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.15;
  float ring = exp(-pow(d / 0.02, 2.0));
  float outer = d > 0.0 ? exp(-d * 16.0) * 0.42 : 0.0;
  float inner = d < 0.0 ? exp(d * 22.0) * 0.45 : 0.0;
  float pulse = 0.75 + 0.25 * sin(t * 0.9 + p.y * 4.0);
  return clamp(ring + (outer + inner) * pulse, 0.0, 1.0);
}

// Purple haze rising from the bottom (artists / trading cards).
float sceneHaze(vec2 p, float t) {
  float y = p.y + 0.5;
  float h = exp(-y * 2.4) * 0.75;
  h += 0.25 * fbm(vec2(p.x * 1.5, y * 2.0 - t * 0.05)) * exp(-y * 1.2);
  h += 0.18 * exp(-pow((p.y - 0.55) / 0.25, 2.0));
  return h;
}

vec3 render(int scene, vec2 p, float t, vec3 pal[5]) {
  float c = cos(uParams.z), s = sin(uParams.z);
  p = mat2(c, -s, s, c) * p * (1.0 + uParams.w);
  float heat = 0.0;
  if (scene == 1) heat = sceneArcs(p, t);
  else if (scene == 2) heat = sceneBlobs(p, t);
  else if (scene == 3) heat = sceneRibbon(p, t);
  else if (scene == 4) heat = scenePortal(p, t);
  else if (scene == 5) heat = sceneHaze(p, t);
  heat *= uAmount;
  return mix(uBg, palette(heat, pal), smoothstep(0.02, 0.22, heat));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  // Subtle magnetic pull toward cursor / finger and tap ripple refraction
  vec2 q = p;
  float ptrDist = length(p - uPointer);
  if (uPointerAmt > 0.001) {
    q -= (p - uPointer) * (0.045 * uPointerAmt * exp(-ptrDist * 3.2));
  }
  float rippleGlow = 0.0;
  if (uRipple.z >= 0.0 && uRipple.z < 1.35) {
    float rDist = length(p - uRipple.xy);
    float radius = uRipple.z * 0.95;
    float wave = exp(-pow((rDist - radius) / 0.055, 2.0)) * (1.0 - uRipple.z / 1.35);
    q += normalize(p - uRipple.xy + vec2(0.0001)) * (wave * 0.032);
    rippleGlow = wave * 0.42;
  }
  vec3 col = uBg;
  if (uMix < 0.999 && uSceneA != 0) {
    uParams = uParamsA; uAmount = uAmountA;
    col = render(uSceneA, q + vec2(0.0, uShiftA), uTimeA, uPalA);
  }
  if (uMix > 0.001) {
    vec3 colB = uBg;
    if (uSceneB != 0) {
      uParams = uParamsB; uAmount = uAmountB;
      colB = render(uSceneB, q + vec2(0.0, uShiftB), uTimeB, uPalB);
    }
    col = mix(col, colB, uMix);
  }

  float fx = mix(uFxA, uFxB, uMix);
  // Soft prismatic aura following pointer + tap shockwave shimmer in current palette
  if (uPointerAmt > 0.001) {
    float aura = exp(-ptrDist * 3.1) * 0.19 * uPointerAmt * fx;
    col += mix(uPalB[2], uPalB[4], 0.55) * aura;
  }
  if (rippleGlow > 0.001) {
    col += mix(uPalB[3], uPalB[4], 0.65) * rippleGlow * fx;
  }
  // Film grain: a fine luminance noise re-rolled ~24 times a second.
  float n = floor(uClock * 24.0);
  float g = fract(sin(dot(gl_FragCoord.xy + vec2(n * 13.1, n * 7.7), vec2(12.9898, 78.233))) * 43758.5453);
  col += (g - 0.5) * 0.04 * fx;
  // Vignette keeps text areas calm.
  col *= 1.0 - min(0.29, 0.18 * fx * dot(p * vec2(0.9, 0.7), p * vec2(0.9, 0.7)));
  outColor = vec4(col, 1.0);
}
`;
