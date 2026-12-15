// GLSL for the theater: the screen, the projector beam, the dust in it, and the
// final film-look pass.

const hash = /* glsl */ `
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
             mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const screenFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uSqueeze;   // 0.5 = anamorphic squeeze, 1.0 = projected through the lens
uniform float uCardTime;  // seconds since the card came up, for a slow push-in
uniform float uLamp;      // projector lamp, 0 to 1
uniform float uFlash;     // a splice flash between cards
uniform float uMotion;    // 0 when the visitor prefers reduced motion
uniform float uGain;
varying vec2 vUv;
${hash}
void main() {
  float frame = floor(uTime * 24.0);
  vec2 weave = (vec2(hash1(frame), hash1(frame + 7.0)) - 0.5) * 0.0016 * uMotion;
  vec2 uv = vUv + weave;
  float zoom = 1.0 - min(uCardTime, 8.0) * 0.006 * uMotion;
  uv = (uv - 0.5) * zoom + 0.5;
  uv.x = 0.5 + (uv.x - 0.5) / uSqueeze;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0);
  vec3 col = texture2D(uMap, uv).rgb * inside;

  vec2 c = vUv - 0.5;
  float hot = 1.08 - dot(c * vec2(1.0, 1.6), c * vec2(1.0, 1.6)) * 0.9;
  col *= hot;
  col *= 0.95 + 0.05 * hash1(frame + 3.0) * uMotion;
  col += (hash2(vUv * vec2(811.0, 337.0) + frame) - 0.5) * 0.035 * uMotion;
  // Projected black is never black: the screen is a white surface in a dim room.
  col = vec3(0.03, 0.027, 0.026) + max(col, vec3(0.0)) * 0.97;
  col = col * uGain * uLamp + uFlash * vec3(1.0, 0.95, 0.85);
  gl_FragColor = vec4(col, 1.0);
}
`;

// The beam is drawn as many thin, camera-facing shafts from the projector port
// to points across the screen. Overlapping additive shafts read as haze.
export const shaftVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec2 aWidth;
attribute float aSide;
attribute float aT;
attribute float aSeed;
attribute float aAlpha;
varying float vT;
varying float vSide;
varying float vSeed;
varying float vAlpha;
void main() {
  vec3 axis = aEnd - aStart;
  vec3 p = aStart + axis * aT;
  vec3 view = normalize(cameraPosition - p);
  vec3 side = normalize(cross(normalize(axis), view));
  float w = mix(aWidth.x, aWidth.y, aT);
  p += side * aSide * w * 0.5;
  vT = aT;
  vSide = aSide;
  vSeed = aSeed;
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const shaftFragment = /* glsl */ `
uniform float uTime;
uniform float uLamp;
uniform float uMotion;
uniform vec3 uColor;
varying float vT;
varying float vSide;
varying float vSeed;
varying float vAlpha;
${hash}
void main() {
  float edge = 1.0 - abs(vSide);
  edge = edge * edge * (3.0 - 2.0 * edge);
  float t = uTime * uMotion;
  float smoke = vnoise(vec2(vT * 7.0 - t * 0.22 + vSeed * 13.0, vSeed * 31.0 + t * 0.05));
  smoke = 0.3 + 0.7 * smoke;
  float flick = 1.0 - 0.18 * hash1(floor(t * 24.0) + vSeed * 50.0) * uMotion;
  float fadeIn = smoothstep(0.0, 0.08, vT);
  float a = vAlpha * edge * smoke * flick * fadeIn * (1.15 - vT * 0.55) * uLamp;
  gl_FragColor = vec4(uColor * a, 1.0);
}
`;

export const dustVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uMotion;
uniform float uSize;
varying float vBright;
void main() {
  float t = uTime * uMotion;
  vec3 p = position;
  p.x += sin(t * 0.21 + aSeed * 40.0) * 0.18 + sin(t * 0.07 + aSeed * 9.0) * 0.3;
  p.y += sin(t * 0.17 + aSeed * 23.0) * 0.14 - mod(t * 0.02 + aSeed * 3.0, 1.0) * 0.25;
  p.z += cos(t * 0.13 + aSeed * 17.0) * 0.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.6 + aSeed) / -mv.z;
  vBright = 0.35 + 0.65 * (0.5 + 0.5 * sin(t * (0.6 + aSeed * 1.7) + aSeed * 60.0));
}
`;

export const dustFragment = /* glsl */ `
uniform float uLamp;
uniform vec3 uColor;
varying float vBright;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor * a * a * vBright * uLamp, 1.0);
}
`;

// Final pass, in display space: lens fringing at the edges, vignette, grain,
// and the fade to black at the end of the push-in.
export const filmPass = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFade: { value: 1 },
    uGrain: { value: 0.05 },
    uRes: { value: [1, 1] },
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uFade;
uniform float uGrain;
uniform vec2 uRes;
varying vec2 vUv;
${hash}
void main() {
  vec2 c = vUv - 0.5;
  vec2 off = c * dot(c, c) * 0.011;
  vec3 col;
  col.r = texture2D(tDiffuse, vUv + off).r;
  col.g = texture2D(tDiffuse, vUv).g;
  col.b = texture2D(tDiffuse, vUv - off).b;
  float vig = smoothstep(0.95, 0.25, length(c * vec2(1.0, 1.15)));
  col *= mix(0.42, 1.0, vig);
  float g = hash2(floor(vUv * uRes) + floor(uTime * 24.0) * 17.31) - 0.5;
  col += g * uGrain;
  gl_FragColor = vec4(col * uFade, 1.0);
}
`,
};
