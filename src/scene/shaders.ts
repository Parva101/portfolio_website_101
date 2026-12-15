// Tilt-shift: sharp in a band around the playhead, softer above and below, so
// the trace reads like a model on a table. No vignette: the page is light.
export const tiltShift = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: [1, 1] },
    uAmount: { value: 4.5 },
    uFocus: { value: 0.5 },
    uBand: { value: 0.16 },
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
    varying vec2 vUv;
    void main() {
      float off = abs(vUv.y - uFocus);
      float k = smoothstep(uBand, uBand + 0.38, off);
      float r = uAmount * k;
      vec4 acc = texture2D(tDiffuse, vUv);
      if (r > 0.3) {
        float w = 1.0;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996;
          float rr = sqrt((float(i) + 0.5) / 16.0) * r;
          acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rr / uRes);
          w += 1.0;
        }
        acc /= w;
      }
      gl_FragColor = acc;
    }
  `,
};
