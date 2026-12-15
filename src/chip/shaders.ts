import { BLOCKS } from "../die/layout";

const N = BLOCKS.length;

export const dieVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// The die surface. The data texture carries pattern brightness (R), oxide
// thickness (G) and metal (B). Colour comes from thin-film interference, so it
// shifts as the light and the camera move, the way a real die does.
export const dieFragment = /* glsl */ `
precision highp float;
uniform sampler2D uData;
uniform vec2 uTexel;
uniform vec3 uCam;
uniform vec3 uLight;
uniform vec3 uKey;
uniform vec4 uRects[${N}];
uniform float uOn[${N}];
uniform float uHover;
uniform float uPower;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorld;

const float N_OX = 1.46;

vec3 film(float t, float c) {
  float d = 2.0 * N_OX * t * c;
  return 0.5 + 0.5 * cos(6.2831853 * d / vec3(650.0, 540.0, 445.0));
}

void main() {
  vec3 d = texture2D(uData, vUv).rgb;
  float lum = d.r;
  float thick = mix(150.0, 520.0, d.g);
  float metal = d.b;

  // Micro relief from the pattern itself.
  float hx = texture2D(uData, vUv + vec2(uTexel.x, 0.0)).r - texture2D(uData, vUv - vec2(uTexel.x, 0.0)).r;
  float hy = texture2D(uData, vUv + vec2(0.0, uTexel.y)).r - texture2D(uData, vUv - vec2(0.0, uTexel.y)).r;
  vec3 N = normalize(vec3(-hx * 1.6, 1.0, hy * 1.6));

  vec3 V = normalize(uCam - vWorld);
  vec3 Lv = uLight - vWorld;
  float dist = length(Lv);
  vec3 L = Lv / dist;
  vec3 K = normalize(uKey);
  vec3 H = normalize(L + V);
  vec3 HK = normalize(K + V);

  // Interference depends on the angle the light arrives at.
  float cosI = clamp(mix(dot(N, H), dot(N, HK), 0.35), 0.0, 1.0);
  float cosT = sqrt(1.0 - (1.0 - cosI * cosI) / (N_OX * N_OX));
  vec3 irid = film(thick, cosT);
  // Real oxide colours are deep and a little dusty, not neon.
  irid = mix(vec3(dot(irid, vec3(0.3333))), irid, 0.72);

  vec3 si = vec3(0.035, 0.04, 0.055);
  vec3 base = mix(si, irid, 0.3 + 0.38 * lum) * (0.22 + 0.72 * lum);
  vec3 metalCol = mix(vec3(0.7, 0.66, 0.6), irid, 0.3) * (0.45 + 0.4 * lum);
  base = mix(base, metalCol, metal * 0.6);

  float atten = 1.8 / (1.0 + dist * dist * 0.3);
  float diff = 0.4 + 0.45 * max(dot(N, K), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 80.0) * (0.15 + metal * 1.1) * atten;
  float specK = pow(max(dot(N, HK), 0.0), 40.0) * (0.08 + metal * 0.45);
  vec3 col = base * diff * (0.7 + 0.4 * atten) + (spec + specK) * mix(vec3(1.0, 0.95, 0.88), irid, 0.55);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  col += irid * fres * 0.18;

  // Blocks power up, and the one under the pointer lights.
  vec2 p = vec2(vUv.x, 1.0 - vUv.y);
  for (int i = 0; i < ${N}; i++) {
    vec4 r = uRects[i];
    if (p.x > r.x && p.x < r.z && p.y > r.y && p.y < r.w) {
      float e = min(min(p.x - r.x, r.z - p.x), min(p.y - r.y, r.w - p.y));
      float edge = 1.0 - smoothstep(0.0, 0.0035, e);
      float inner = 1.0 - smoothstep(0.0, 0.03, e);
      float on = uOn[i];
      float hov = abs(float(i) - uHover) < 0.5 ? 1.0 : 0.0;
      col += vec3(1.0, 0.8, 0.46) * (edge * 0.85 + inner * 0.06) * on;
      col = mix(col, col * 1.45 + vec3(0.06, 0.045, 0.02), hov * 0.7);
      col += vec3(1.0, 0.86, 0.58) * edge * hov * 1.3;
    }
  }
  col *= uPower;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Macro lens: a band of sharp focus with soft falloff, a little fringing and a vignette.
export const lensPass = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: [1, 1] },
    uAmount: { value: 6 },
    uFocus: { value: 0.5 },
    uBand: { value: 0.14 },
    uFade: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uAmount;
    uniform float uFocus;
    uniform float uBand;
    uniform float uFade;
    varying vec2 vUv;
    void main() {
      float off = abs(vUv.y - uFocus) + abs(vUv.x - 0.5) * 0.22;
      float k = smoothstep(uBand, uBand + 0.42, off);
      float r = uAmount * k;
      vec3 acc = texture2D(tDiffuse, vUv).rgb;
      float w = 1.0;
      if (r > 0.35) {
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996;
          float rr = sqrt((float(i) + 0.5) / 16.0) * r;
          acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rr / uRes).rgb;
          w += 1.0;
        }
      }
      vec3 col = acc / w;
      vec2 q = vUv - 0.5;
      float edge = dot(q, q);
      col.r = mix(col.r, texture2D(tDiffuse, vUv - q * 0.004).r, smoothstep(0.05, 0.4, edge));
      col *= 1.0 - edge * 0.85;
      gl_FragColor = vec4(col * uFade, 1.0);
    }
  `,
};
