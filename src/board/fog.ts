import * as THREE from "three";

// One fog layer: animated fbm noise, cleared where White can see and around the cursor.
export function makeFogMaterial(color: THREE.Color, vision: THREE.DataTexture) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uVision: { value: vision },
      uCursor: { value: new THREE.Vector2(99, 99) },
      uCursorRadius: { value: 1.6 },
      uReveal: { value: 0 },
      uDensity: { value: 0.8 },
      uSeed: { value: 0 },
      uColor: { value: color },
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uCursorRadius, uReveal, uDensity, uSeed;
      uniform vec2 uCursor;
      uniform vec3 uColor;
      uniform sampler2D uVision;
      varying vec2 vWorld;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
        return v;
      }

      void main() {
        // Board spans -4..4 on x and z. Rank 1 is at +z (near the viewer).
        vec2 uv = vec2((vWorld.x + 4.0) / 8.0, (4.0 - vWorld.y) / 8.0);
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float seen = texture2D(uVision, clamp(uv, 0.0, 1.0)).r * inside * uReveal;

        float d = distance(vWorld, uCursor);
        float lamp = 1.0 - smoothstep(uCursorRadius * 0.35, uCursorRadius, d);

        float clear = max(seen * 0.86, lamp);
        vec2 drift = vec2(uTime * 0.05, -uTime * 0.03);
        float n = fbm(vWorld * 0.55 + drift + uSeed);
        float wisps = smoothstep(0.25, 0.85, n);

        // Off the board the fog thickens into the page background.
        float edge = smoothstep(4.0, 7.5, max(abs(vWorld.x), abs(vWorld.y)));
        float a = uDensity * mix(0.55 + 0.45 * wisps, 1.0, edge) * (1.0 - clear * (1.0 - edge));
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

export function makeVisionTexture() {
  const data = new Uint8Array(64 * 4);
  const tex = new THREE.DataTexture(data, 8, 8, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function writeVision(tex: THREE.DataTexture, seen: boolean[]) {
  const data = tex.image.data as Uint8Array;
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      // Texture row 0 is uv.y = 0, which the shader maps to the near edge (rank 1).
      const row = rank;
      const i = (row * 8 + file) * 4;
      const v = seen[rank * 8 + file] ? 255 : 0;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  tex.needsUpdate = true;
}
