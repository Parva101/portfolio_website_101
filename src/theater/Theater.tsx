import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Film } from "../films";
import { Reel } from "./reel";
import * as S from "./shaders";

// Units are roughly meters. The audience faces -z; the screen hangs at z = -12.
const SCREEN = { w: 11.6, h: 11.6 / 2.39, y: 4.2, z: -12 };
const CURVE = 0.012; // the screen bows toward the audience at its edges
const PORT = new THREE.Vector3(0, 6.6, 13.5); // projection booth window
const ROWS = 12;
const BASE_CAM = new THREE.Vector3(0, 4.6, 7.0);
const BASE_LOOK = new THREE.Vector3(0, 2.75, -12);

export type TheaterProps = {
  progress: { current: number };
  reducedMotion: boolean;
  onFilm: (film: Film | null) => void;
  onOpen: (film: Film | null) => void;
  onReady: () => void;
  onFail: () => void;
};

const rowZ = (i: number) => -6.4 + i * 1.05;
const rowFloor = (i: number) => i * 0.22;
const bow = (x: number) => 0.018 * x * x;
const screenPoint = (u: number, v: number) => {
  const x = u * SCREEN.w;
  return new THREE.Vector3(x, SCREEN.y + v * SCREEN.h, SCREEN.z + CURVE * x * x);
};

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function curtain(w: number, h: number, folds: number, depth: number, outer: -1 | 0 | 1) {
  const g = new THREE.PlaneGeometry(w, h, Math.round(folds * 12), 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const u = x / w + 0.5;
    // Folds bunch up toward the outer edge, where the curtain is gathered.
    const gather = outer === 0 ? 1 : 0.55 + 0.9 * (outer > 0 ? u : 1 - u);
    const z = Math.sin(u * folds * Math.PI * 2 + Math.sin(y * 0.35) * 0.6) * depth * gather;
    p.setZ(i, z);
  }
  g.computeVertexNormals();
  return g;
}

function seatGeometry() {
  const w = 0.54;
  const h = 0.8;
  const r = 0.2;
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h - r);
  s.quadraticCurveTo(w / 2, h, w / 2 - r, h);
  s.lineTo(-w / 2 + r, h);
  s.quadraticCurveTo(-w / 2, h, -w / 2, h - r);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 8,
  });
  g.translate(0, 0, -0.06);
  return g;
}

function seatXs() {
  const xs: number[] = [];
  for (let k = 0; k < 13; k++) xs.push(-3.6 + k * 0.6);
  for (let k = 0; k < 5; k++) xs.push(4.9 + k * 0.6, -4.9 - k * 0.6);
  return xs;
}

export default function Theater(props: TheaterProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    } catch {
      latest.current.onFail();
      return;
    }
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);

    RectAreaLightUniformsLib.init();
    const trash: { dispose(): void }[] = [];
    const keep = <T extends { dispose(): void }>(x: T) => {
      trash.push(x);
      return x;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#060203");
    scene.fog = new THREE.FogExp2("#0a0406", 0.022);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90);

    // ---- The screen -------------------------------------------------------
    const reel = new Reel();
    const screenGeo = keep(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h, 48, 1));
    {
      const p = screenGeo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, CURVE * p.getX(i) ** 2);
    }
    const screenMat = keep(
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: reel.texture },
          uTime: { value: 0 },
          uSqueeze: { value: 0.5 },
          uCardTime: { value: 0 },
          uLamp: { value: 0 },
          uFlash: { value: 0 },
          uMotion: { value: 1 },
          uGain: { value: 1.25 },
        },
        vertexShader: S.screenVertex,
        fragmentShader: S.screenFragment,
      }),
    );
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, SCREEN.y, SCREEN.z);
    scene.add(screen);

    const black = keep(new THREE.MeshBasicMaterial({ color: "#020101" }));
    const masking = new THREE.Mesh(keep(new THREE.PlaneGeometry(SCREEN.w + 1.6, SCREEN.h + 1.4)), black);
    masking.position.set(0, SCREEN.y, SCREEN.z - 0.08);
    scene.add(masking);

    // ---- The room ---------------------------------------------------------
    const wallMat = keep(new THREE.MeshStandardMaterial({ color: "#0c0608", roughness: 1 }));
    const darkMat = keep(new THREE.MeshStandardMaterial({ color: "#060304", roughness: 1 }));
    const backWall = new THREE.Mesh(keep(new THREE.PlaneGeometry(24, 14)), darkMat);
    backWall.position.set(0, 4, SCREEN.z - 0.2);
    scene.add(backWall);
    const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(24, 40)), darkMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.2, 2);
    scene.add(floor);
    const ceiling = new THREE.Mesh(keep(new THREE.PlaneGeometry(24, 40)), darkMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 10.5, 2);
    scene.add(ceiling);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 14)), wallMat);
      wall.rotation.y = -side * (Math.PI / 2);
      wall.position.set(side * 8.8, 4, 2);
      scene.add(wall);
    }

    // Acoustic fins along the side walls catch the screen's light edge-on.
    const finGeo = keep(new THREE.BoxGeometry(0.1, 8.4, 0.3));
    const finMat = keep(new THREE.MeshStandardMaterial({ color: "#12080b", roughness: 0.95 }));
    const finSpots: THREE.Vector3[] = [];
    for (const side of [-1, 1]) for (let z = -10; z < 3; z += 1.9) finSpots.push(new THREE.Vector3(side * 8.68, 4.1, z));
    const fins = new THREE.InstancedMesh(finGeo, finMat, finSpots.length);
    finSpots.forEach((v, i) => fins.setMatrixAt(i, new THREE.Matrix4().makeTranslation(v.x, v.y, v.z)));
    scene.add(fins);

    // Wall sconces: warm and dim, the house lights at half.
    const sconceMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.15, 0.45) }));
    const sconceGeo = keep(new THREE.BoxGeometry(0.05, 0.46, 0.2));
    for (const side of [-1, 1]) {
      for (const z of [-7.5, -1.5, 4.5, 10.5]) {
        const m = new THREE.Mesh(sconceGeo, sconceMat);
        m.position.set(side * 8.5, 2.9, z);
        scene.add(m);
      }
    }

    // Curtains frame the screen.
    const velvet = keep(
      new THREE.MeshPhysicalMaterial({
        color: "#661222",
        roughness: 0.7,
        sheen: 1,
        sheenColor: new THREE.Color("#ff6a82"),
        sheenRoughness: 0.35,
      }),
    );
    for (const side of [-1, 1] as const) {
      const g = keep(curtain(3.0, 9.2, 5, 0.16, side));
      const m = new THREE.Mesh(g, velvet);
      m.position.set(side * (SCREEN.w / 2 + 1.45), 4.1, SCREEN.z + 0.4);
      scene.add(m);
    }
    const valance = new THREE.Mesh(keep(curtain(19, 1.5, 16, 0.09, 0)), velvet);
    valance.position.set(0, SCREEN.y + SCREEN.h / 2 + 0.85, SCREEN.z + 0.55);
    scene.add(valance);

    // Seats: raked rows that curve toward the screen.
    const xs = seatXs();
    const seatGeo = keep(seatGeometry());
    const seats = new THREE.InstancedMesh(seatGeo, velvet, ROWS * xs.length);
    {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      let n = 0;
      for (let i = 0; i < ROWS; i++) {
        for (const x of xs) {
          e.set(-0.12, -x * 0.028, 0);
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(x, rowFloor(i) + 0.46, rowZ(i) + bow(x)), q, new THREE.Vector3(1, 1, 1));
          seats.setMatrixAt(n++, m);
        }
      }
    }
    scene.add(seats);

    // A few people already watching.
    const heads: THREE.BufferGeometry[] = [];
    const audience: [number, number][] = [
      [0, -1.2], [1, 2.4], [2, -3.0], [3, 0.6], [2, 5.5], [5, -5.5], [6, 1.8], [8, -0.6], [4, -2.4], [7, 3.0],
    ];
    for (const [row, x] of audience) {
      const head = new THREE.SphereGeometry(0.118, 18, 12);
      head.scale(1, 1.15, 1);
      head.translate(x, rowFloor(row) + 1.36, rowZ(row) + bow(x) - 0.12);
      const shoulders = new THREE.SphereGeometry(0.24, 18, 10);
      shoulders.scale(1, 0.5, 0.6);
      shoulders.translate(x, rowFloor(row) + 1.2, rowZ(row) + bow(x) - 0.18);
      heads.push(head, shoulders);
    }
    const headMat = keep(new THREE.MeshStandardMaterial({ color: "#0b0607", roughness: 0.8 }));
    const people = new THREE.Mesh(keep(mergeGeometries(heads)), headMat);
    heads.forEach((g) => g.dispose());
    scene.add(people);

    // Aisle step lights.
    const stepMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 1.5, 0.45) }));
    const stepGeo = keep(new THREE.BoxGeometry(0.2, 0.035, 0.035));
    const steps = new THREE.InstancedMesh(stepGeo, stepMat, ROWS * 2);
    for (let i = 0; i < ROWS; i++) {
      for (const [k, x] of [-4.25, 4.25].entries()) {
        steps.setMatrixAt(i * 2 + k, new THREE.Matrix4().makeTranslation(x, rowFloor(i) + 0.06, rowZ(i) + bow(x) + 0.5));
      }
    }
    scene.add(steps);

    // ---- Light ------------------------------------------------------------
    const screenLight = new THREE.RectAreaLight("#ffffff", 0, SCREEN.w, SCREEN.h);
    screenLight.position.set(0, SCREEN.y, SCREEN.z + 0.35);
    screenLight.lookAt(0, SCREEN.y, 30);
    scene.add(screenLight);
    scene.add(new THREE.HemisphereLight("#4a2630", "#000000", 0.16));
    // Spill from the booth behind the audience, so the seat backs read.
    const spill = new THREE.PointLight("#ff8a5c", 3.2, 24, 1.2);
    spill.position.set(0, 7.5, 11);
    scene.add(spill);
    const lightTarget = new THREE.Color("#ffffff");

    // ---- The projector beam ----------------------------------------------
    const rand = rng(42);
    const SHAFTS = small ? 44 : 72;
    const sStart: number[] = [];
    const sEnd: number[] = [];
    const sWidth: number[] = [];
    const sSide: number[] = [];
    const sT: number[] = [];
    const sSeed: number[] = [];
    const sAlpha: number[] = [];
    const sIndex: number[] = [];
    for (let i = 0; i < SHAFTS; i++) {
      const wide = i < 10;
      const a = PORT.clone().add(new THREE.Vector3((rand() - 0.5) * 0.12, (rand() - 0.5) * 0.08, 0));
      const b = wide ? screenPoint((rand() - 0.5) * 0.7, (rand() - 0.5) * 0.6) : screenPoint(rand() - 0.5, rand() - 0.5);
      const w0 = 0.02 + rand() * 0.05;
      const w1 = wide ? 3.2 + rand() * 2.6 : 0.25 + rand() * 1.1;
      const alpha = wide ? 0.012 + rand() * 0.01 : 0.012 + rand() * 0.03;
      const seed = rand();
      const base = i * 4;
      for (const [t, side] of [
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 1],
      ]) {
        sStart.push(a.x, a.y, a.z);
        sEnd.push(b.x, b.y, b.z);
        sWidth.push(w0, w1);
        sSide.push(side);
        sT.push(t);
        sSeed.push(seed);
        sAlpha.push(alpha);
      }
      sIndex.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const shaftGeo = keep(new THREE.BufferGeometry());
    shaftGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Array(SHAFTS * 12).fill(0), 3));
    shaftGeo.setAttribute("aStart", new THREE.Float32BufferAttribute(sStart, 3));
    shaftGeo.setAttribute("aEnd", new THREE.Float32BufferAttribute(sEnd, 3));
    shaftGeo.setAttribute("aWidth", new THREE.Float32BufferAttribute(sWidth, 2));
    shaftGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(sSide, 1));
    shaftGeo.setAttribute("aT", new THREE.Float32BufferAttribute(sT, 1));
    shaftGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(sSeed, 1));
    shaftGeo.setAttribute("aAlpha", new THREE.Float32BufferAttribute(sAlpha, 1));
    shaftGeo.setIndex(sIndex);
    shaftGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 30);
    const beamColor = new THREE.Color("#ffdcaa");
    const shaftMat = keep(
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uLamp: { value: 0 }, uMotion: { value: 1 }, uColor: { value: beamColor } },
        vertexShader: S.shaftVertex,
        fragmentShader: S.shaftFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const beam = new THREE.Mesh(shaftGeo, shaftMat);
    beam.frustumCulled = false;
    scene.add(beam);

    // Dust drifting through the beam.
    const DUST = small ? 500 : 1000;
    const dPos = new Float32Array(DUST * 3);
    const dSeed = new Float32Array(DUST);
    for (let i = 0; i < DUST; i++) {
      const t = 0.12 + 0.74 * Math.cbrt(rand());
      const end = screenPoint((rand() - 0.5) * 0.98, (rand() - 0.5) * 0.98);
      const p = PORT.clone().lerp(end, t);
      dPos.set([p.x, p.y, p.z], i * 3);
      dSeed[i] = rand();
    }
    const dustGeo = keep(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
    dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1));
    const dustMat = keep(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMotion: { value: 1 },
          uLamp: { value: 0 },
          uSize: { value: 30 },
          uColor: { value: new THREE.Color("#fff0d2").multiplyScalar(0.8) },
        },
        vertexShader: S.dustVertex,
        fragmentShader: S.dustFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    scene.add(dust);

    // ---- Post -------------------------------------------------------------
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
    const composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const film = new ShaderPass(S.filmPass);
    composer.addPass(film);

    // ---- Size -------------------------------------------------------------
    let endDistance = 5.4;
    const resize = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      film.uniforms.uRes.value = [w * dpr, h * dpr];
      const aspect = w / h;
      camera.aspect = aspect;
      // Keep the whole screen and a little curtain in frame at any shape.
      const dist = BASE_CAM.z - SCREEN.z;
      const needW = (SCREEN.w / 2 + 0.9) / dist / aspect;
      const half = Math.max(Math.tan(THREE.MathUtils.degToRad(18)), needW);
      camera.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2;
      camera.updateProjectionMatrix();
      const hw = half * aspect;
      endDistance = Math.min(SCREEN.h / 2 / half, SCREEN.w / 2 / hw) * 0.9;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // ---- Input ------------------------------------------------------------
    const pointer = new THREE.Vector2();
    const look = new THREE.Vector2();
    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    let hovering = false;
    const hitScreen = (e: PointerEvent | MouseEvent) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.intersectObject(screen, false).length > 0;
    };
    const onMove = (e: PointerEvent) => {
      hovering = hitScreen(e) && latest.current.progress.current < 0.2;
      el.style.cursor = hovering ? "pointer" : "";
      if (e.pointerType === "mouse") pointer.set(ndc.x, ndc.y);
    };
    const onLeave = () => {
      hovering = false;
      pointer.set(0, 0);
      el.style.cursor = "";
    };
    const onClick = (e: MouseEvent) => {
      if (hitScreen(e)) latest.current.onOpen(reel.film);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("click", onClick);

    let visible = true;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0 });
    io.observe(el);

    // ---- Run --------------------------------------------------------------
    let started = -1; // when the lamp was struck, in seconds
    let cardAt = 0;
    let nextAt = Infinity;
    let advancing = false;
    let flash = 0;
    let announced = false;
    let disposed = false;
    const t0 = performance.now();
    let last = t0;

    const warm = new THREE.Color("#fff1dc");
    const lightFrom = (c: THREE.Color) => {
      const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
      return c.clone().lerp(warm, 0.3).multiplyScalar(Math.max(1, 0.2 / Math.max(0.02, l)));
    };

    reel.ready.then(() => {
      if (disposed) return;
      screenMat.uniforms.uMap.value = reel.texture;
      lightTarget.copy(lightFrom(reel.color()));
      started = (performance.now() - t0) / 1000;
      cardAt = started;
      nextAt = started + 7.5;
    });

    const lampAt = (t: number, motion: boolean) => {
      if (started < 0) return 0;
      const s = t - started;
      if (!motion) return Math.min(1, s * 2);
      if (s < 0.3) return 0;
      if (s < 1.0) {
        const k = Math.floor(s * 16);
        return Math.sin(k * 91.7) > 0.1 ? 0.45 + 0.55 * Math.abs(Math.sin(k * 13.1)) : 0.04;
      }
      return 1;
    };

    const ease = (x: number) => x * x * (3 - 2 * x);
    const lookAt = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const endCam = new THREE.Vector3();
    const endLook = new THREE.Vector3(0, SCREEN.y, SCREEN.z);

    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      const { reducedMotion, progress } = latest.current;
      const motion = !reducedMotion;
      const m = motion ? 1 : 0;

      // Cards.
      if (!advancing && t >= nextAt) {
        if (hovering) nextAt = t + 1;
        else {
          advancing = true;
          reel.advance().then(() => {
            if (disposed) return;
            screenMat.uniforms.uMap.value = reel.texture;
            flash = motion ? 0.55 : 0;
            cardAt = (performance.now() - t0) / 1000;
            nextAt = cardAt + (reel.index < 0 ? 7.5 : motion ? 4.6 : 8);
            try {
              lightTarget.copy(lightFrom(reel.color()));
            } catch {
              lightTarget.copy(lightFrom(new THREE.Color(reel.film?.palette.bg ?? "#ffffff")));
            }
            latest.current.onFilm(reel.film);
            advancing = false;
          });
        }
      }

      const lamp = lampAt(t, motion);
      const sinceStart = started < 0 ? 0 : t - started;
      const squeeze = !motion ? 1 : 0.5 + 0.5 * ease(Math.min(1, Math.max(0, (sinceStart - 1.0) / 1.5)));
      flash *= Math.exp(-dt * 14);

      const su = screenMat.uniforms;
      su.uTime.value = t;
      su.uLamp.value = lamp;
      su.uSqueeze.value = reel.index < 0 ? squeeze : 1;
      su.uCardTime.value = t - cardAt;
      su.uFlash.value = flash * 0.4;
      su.uMotion.value = m;

      shaftMat.uniforms.uTime.value = t;
      shaftMat.uniforms.uLamp.value = lamp;
      shaftMat.uniforms.uMotion.value = m;
      dustMat.uniforms.uTime.value = t;
      dustMat.uniforms.uLamp.value = lamp;
      dustMat.uniforms.uMotion.value = m;
      dustMat.uniforms.uSize.value = 22 * renderer.getPixelRatio();

      // The room is lit by whatever is on screen.
      screenLight.color.lerp(lightTarget, 1 - Math.exp(-dt * 6));
      const flicker = motion ? 0.94 + 0.06 * Math.sin(t * 150.8) * Math.sin(t * 61.3) : 1;
      screenLight.intensity = 24 * lamp * flicker + flash * 20;
      beamColor.set("#ffdcaa").lerp(screenLight.color, 0.35);

      // Camera: slow drift, a little parallax, and the push-in on scroll.
      look.lerp(pointer, 1 - Math.exp(-dt * 3));
      const p = Math.min(1, Math.max(0, progress.current));
      const e = ease(p);
      endCam.set(0, SCREEN.y, SCREEN.z + endDistance);
      camPos.copy(BASE_CAM).lerp(endCam, e);
      lookAt.copy(BASE_LOOK).lerp(endLook, e);
      const drift = motion ? 1 : 0;
      const free = 1 - e;
      camPos.x += (look.x * 0.35 + Math.sin(t * 0.11) * 0.08 * drift) * free;
      camPos.y += (look.y * 0.12 + Math.sin(t * 0.07) * 0.04 * drift) * free;
      lookAt.x += look.x * 0.9 * free;
      lookAt.y += look.y * 0.45 * free;
      camera.position.copy(camPos);
      camera.lookAt(lookAt);

      film.uniforms.uTime.value = t * m;
      film.uniforms.uGrain.value = motion ? 0.05 : 0.03;
      film.uniforms.uFade.value = (1 - ease(Math.min(1, Math.max(0, (p - 0.78) / 0.22)))) * Math.min(1, 0.15 + lamp);

      composer.render(dt);
      if (!announced && started >= 0) {
        announced = true;
        latest.current.onReady();
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("click", onClick);
      trash.forEach((x) => x.dispose());
      seats.dispose();
      fins.dispose();
      steps.dispose();
      reel.dispose();
      bloom.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="theater" aria-hidden="true" />;
}
