import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { BLOCKS, blockAt, blockRect, dieData, pads } from "../die/layout";
import { along, BODY, boardTextures, capPlacements, ceramicTexture, HALF, LEADS, lidTextures, sideToWorld } from "./textures";
import * as S from "./shaders";

export type ChipProps = {
  progress: { current: number };
  reducedMotion: boolean;
  labels: { current: (HTMLElement | null)[] };
  onBlock: (id: string) => void;
  onReady: () => void;
  onFail: () => void;
};

// World units: the ceramic package is 4 across. Heights of each layer:
const Y = { slab: 0.12, shelf: 0.3, ring: 0.4, top: 0.54, dieTop: 0.363 };
const DIE = 1.5;
const LID = 2.74;
const LID_Y = 0.556 + 0.025;
const FOV = 30;
const START_POS = new THREE.Vector3(1.5, 6.3, 7.5);
const START_LOOK = new THREE.Vector3(0, 0.15, 0.3);
const END_LOOK = new THREE.Vector3(0, Y.dieTop, 0);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const sideAngle = [Math.PI / 2, 0, -Math.PI / 2, Math.PI]; // rotates +x outward for each side

function roundedSquare(side: number, r: number) {
  const s = new THREE.Shape();
  const h = side / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

// A flat layer of the package, extruded upward from y = 0.
function layer(outer: number, hole: number | null, height: number, bevel = 0.01) {
  const s = roundedSquare(outer, 0.14);
  if (hole) s.holes.push(roundedSquare(hole, 0.05));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: height - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

// A gull-wing lead, seen from the side: out of the body, down, and a foot on the pad.
function leadGeometry() {
  const pts: [number, number][] = [
    [-0.04, 0.285],
    [0.105, 0.285],
    [0.212, 0.03],
    [0.44, 0.03],
    [0.44, 0.0],
    [0.19, 0.0],
    [0.083, 0.255],
    [-0.04, 0.255],
  ];
  const s = new THREE.Shape();
  s.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => s.lineTo(...p));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
  g.translate(0, 0, -0.05);
  return g;
}

const fingerAlong = (i: number) => (i - (LEADS - 1) / 2) * 0.108;
const outward = (side: number) => {
  const [x, z] = sideToWorld(side, 0, 1);
  return new THREE.Vector3(x, 0, z);
};

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all(["800 40px Archivo", "700 40px Archivo", "600 40px Archivo"].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* draw with the fallback face */
  }
}

export default function Chip(props: ChipProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const el = host.current!;
    let disposed = false;
    let cleanup = () => {};

    const start = async () => {
      await fontsReady();
      if (disposed) return;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
      } catch {
        latest.current.onFail();
        return;
      }
      const small = Math.min(window.innerWidth, window.innerHeight) < 700;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      el.appendChild(renderer.domElement);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const trash: { dispose(): void }[] = [];
      const keep = <T extends { dispose(): void }>(x: T) => {
        trash.push(x);
        return x;
      };
      const tex = (c: HTMLCanvasElement, srgb: boolean) => {
        const t = keep(new THREE.CanvasTexture(c));
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, maxAniso);
        return t;
      };

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#040505");
      const fog = new THREE.Fog("#040505", 9, 26);
      scene.fog = fog;
      const pmrem = keep(new THREE.PMREMGenerator(renderer));
      const envRT = keep(pmrem.fromScene(new RoomEnvironment(), 0.04));
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.32;
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 80);

      // ---- Board ------------------------------------------------------------
      const board = boardTextures(small ? 2048 : 3072);
      const boardMat = keep(
        new THREE.MeshStandardMaterial({
          map: tex(board.color, true),
          roughnessMap: tex(board.props, false),
          metalnessMap: tex(board.props, false),
          bumpMap: tex(board.height, false),
          bumpScale: 1.4,
          roughness: 1,
          metalness: 1,
        }),
      );
      const boardMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(HALF * 2, HALF * 2)), boardMat);
      boardMesh.rotation.x = -Math.PI / 2;
      boardMesh.receiveShadow = true;
      scene.add(boardMesh);
      const outerMat = keep(new THREE.MeshStandardMaterial({ color: "#0b0e0d", roughness: 0.52 }));
      const outer = new THREE.Mesh(keep(new THREE.PlaneGeometry(80, 80)), outerMat);
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = -0.002;
      outer.receiveShadow = true;
      scene.add(outer);

      // ---- Package ----------------------------------------------------------
      const ceramicTex = tex(ceramicTexture(512), true);
      ceramicTex.wrapS = ceramicTex.wrapT = THREE.RepeatWrapping;
      ceramicTex.repeat.set(0.3, 0.3);
      const ceramic = keep(
        new THREE.MeshPhysicalMaterial({ map: ceramicTex, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.55 }),
      );
      const gold = keep(new THREE.MeshPhysicalMaterial({ color: "#eec77e", metalness: 1, roughness: 0.3 }));
      const goldSoft = keep(new THREE.MeshPhysicalMaterial({ color: "#e2bb72", metalness: 1, roughness: 0.42 }));
      const tin = keep(new THREE.MeshStandardMaterial({ color: "#d3d6d9", metalness: 1, roughness: 0.3 }));

      const pkg = new THREE.Group();
      scene.add(pkg);
      const addLayer = (g: THREE.BufferGeometry, y: number, m: THREE.Material, shadows = true) => {
        const mesh = new THREE.Mesh(keep(g), m);
        mesh.position.y = y;
        mesh.castShadow = shadows;
        mesh.receiveShadow = true;
        pkg.add(mesh);
        return mesh;
      };
      addLayer(layer(BODY, null, Y.shelf - Y.slab), Y.slab, ceramic);
      addLayer(layer(BODY, 1.95, Y.ring - Y.shelf), Y.shelf, ceramic);
      addLayer(layer(BODY, 2.45, Y.top - Y.ring), Y.ring, ceramic);
      addLayer(layer(2.86, 2.5, 0.014, 0.003), Y.top, gold, false);

      const attach = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.74, 1.74)), goldSoft);
      attach.rotation.x = -Math.PI / 2;
      attach.position.y = Y.shelf + 0.001;
      attach.receiveShadow = true;
      pkg.add(attach);

      // Leads and bond fingers, both instanced.
      const lead = new THREE.InstancedMesh(keep(leadGeometry()), tin, LEADS * 4);
      const finger = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.15, 0.012, 0.05)), gold, LEADS * 4);
      lead.castShadow = true;
      lead.receiveShadow = true;
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      const yAxis = new THREE.Vector3(0, 1, 0);
      for (let side = 0; side < 4; side++) {
        q.setFromAxisAngle(yAxis, sideAngle[side]);
        for (let i = 0; i < LEADS; i++) {
          const [lx, lz] = sideToWorld(side, along(i), BODY / 2);
          m4.compose(new THREE.Vector3(lx, 0, lz), q, one);
          lead.setMatrixAt(side * LEADS + i, m4);
          const [fx, fz] = sideToWorld(side, fingerAlong(i), 1.075);
          m4.compose(new THREE.Vector3(fx, Y.ring + 0.006, fz), q, one);
          finger.setMatrixAt(side * LEADS + i, m4);
        }
      }
      pkg.add(lead, finger);

      // ---- Die ----------------------------------------------------------------
      const dieTex = tex(dieData(small ? 1536 : 2048), false);
      dieTex.generateMipmaps = true;
      dieTex.minFilter = THREE.LinearMipmapLinearFilter;
      const silicon = keep(new THREE.MeshStandardMaterial({ color: "#1d2027", roughness: 0.25, metalness: 0.35 }));
      const dieBody = new THREE.Mesh(keep(new THREE.BoxGeometry(DIE, Y.dieTop - Y.shelf - 0.001, DIE)), silicon);
      dieBody.position.y = (Y.dieTop + Y.shelf) / 2;
      dieBody.castShadow = true;
      pkg.add(dieBody);
      const rects = BLOCKS.map((b) => {
        const r = blockRect(b);
        return new THREE.Vector4(r.x0, r.y0, r.x1, r.y1);
      });
      const dieMat = keep(
        new THREE.ShaderMaterial({
          uniforms: {
            uData: { value: dieTex },
            uTexel: { value: new THREE.Vector2(1.5 / 2048, 1.5 / 2048) },
            uCam: { value: new THREE.Vector3() },
            uLight: { value: new THREE.Vector3(0, 2.5, 0) },
            uKey: { value: new THREE.Vector3(-0.4, 1, 0.5) },
            uRects: { value: rects },
            uOn: { value: BLOCKS.map(() => 0) },
            uHover: { value: -1 },
            uPower: { value: 1 },
            uTime: { value: 0 },
          },
          vertexShader: S.dieVertex,
          fragmentShader: S.dieFragment,
        }),
      );
      const dieTop = new THREE.Mesh(keep(new THREE.PlaneGeometry(DIE, DIE)), dieMat);
      dieTop.rotation.x = -Math.PI / 2;
      dieTop.position.y = Y.dieTop + 0.0006;
      pkg.add(dieTop);

      // Bond wires from every die pad to its finger.
      const wires: THREE.BufferGeometry[] = [];
      for (const p of pads()) {
        const s = new THREE.Vector3((p.x - 0.5) * DIE, Y.dieTop + 0.002, (p.y - 0.5) * DIE);
        const [fx, fz] = sideToWorld(p.side, fingerAlong(p.i), 1.03);
        const e = new THREE.Vector3(fx, Y.ring + 0.012, fz);
        const o = outward(p.side);
        const curve = new THREE.CubicBezierCurve3(
          s,
          s.clone().add(new THREE.Vector3(0, 0.17, 0)).addScaledVector(o, 0.05),
          e.clone().add(new THREE.Vector3(0, 0.11, 0)).addScaledVector(o, -0.13),
          e,
        );
        wires.push(new THREE.TubeGeometry(curve, 20, 0.0055, 5, false));
      }
      const wireGeo = keep(mergeGeometries(wires)!);
      wires.forEach((w) => w.dispose());
      const wireMesh = new THREE.Mesh(wireGeo, keep(new THREE.MeshPhysicalMaterial({ color: "#ffd27a", metalness: 1, roughness: 0.18 })));
      pkg.add(wireMesh);

      // ---- Lid ----------------------------------------------------------------
      const lidTex = lidTextures(small ? 1024 : 2048);
      const lidTopMat = keep(
        new THREE.MeshPhysicalMaterial({
          map: tex(lidTex.color, true),
          roughnessMap: tex(lidTex.props, false),
          metalnessMap: tex(lidTex.props, false),
          roughness: 1,
          metalness: 1,
          anisotropy: 0.45,
        }),
      );
      const lid = new THREE.Group();
      const lidBody = new THREE.Mesh(keep(new RoundedBoxGeometry(LID, 0.05, LID, 3, 0.018)), gold);
      lidBody.castShadow = true;
      const lidTop = new THREE.Mesh(keep(new THREE.PlaneGeometry(LID - 0.03, LID - 0.03)), lidTopMat);
      lidTop.rotation.x = -Math.PI / 2;
      lidTop.position.y = 0.0252;
      lid.add(lidBody, lidTop);
      lid.position.y = LID_Y;
      scene.add(lid);

      // ---- Capacitors -----------------------------------------------------------
      const capSpots = capPlacements();
      const capBody = new THREE.InstancedMesh(
        keep(new THREE.BoxGeometry(0.27, 0.15, 0.17)),
        keep(new THREE.MeshStandardMaterial({ color: "#b0926c", roughness: 0.62 })),
        capSpots.length,
      );
      const capEnd = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.08, 0.16, 0.18)), tin, capSpots.length * 2);
      capBody.castShadow = capEnd.castShadow = true;
      capSpots.forEach((c, k) => {
        q.setFromAxisAngle(yAxis, -c.rot);
        m4.compose(new THREE.Vector3(c.x, 0.075, c.z), q, one);
        capBody.setMatrixAt(k, m4);
        for (const s of [-1, 1]) {
          const pos = new THREE.Vector3(c.x + Math.cos(c.rot) * s * 0.17, 0.08, c.z + Math.sin(c.rot) * s * 0.17);
          m4.compose(pos, q, one);
          capEnd.setMatrixAt(k * 2 + (s > 0 ? 1 : 0), m4);
        }
      });
      scene.add(capBody, capEnd);

      // ---- Light ----------------------------------------------------------------
      const key = new THREE.DirectionalLight("#fff3e2", 1.7);
      key.position.set(-4, 9, 5);
      key.castShadow = true;
      key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
      const sc = key.shadow.camera;
      sc.left = sc.bottom = -6;
      sc.right = sc.top = 6;
      sc.near = 1;
      sc.far = 30;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.015;
      scene.add(key);
      const rim = new THREE.DirectionalLight("#9db6ff", 0.7);
      rim.position.set(6, 3.5, -6);
      scene.add(rim);
      const lamp = new THREE.PointLight("#ffe0b0", 5, 0, 2);
      lamp.position.set(-3.5, 2.6, 0);
      scene.add(lamp);

      // ---- Post -------------------------------------------------------------------
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
      const composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 0.96);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const lens = new ShaderPass(S.lensPass);
      composer.addPass(lens);

      // ---- Size -------------------------------------------------------------------
      let pull = 1; // how far the opening shot backs off to fit narrow screens
      let lift = 0; // on tall screens the package sits high, clear of the intro text
      let viewW = 1;
      let viewH = 1;
      let shift = -1;
      const endPos = new THREE.Vector3();
      const widths: number[] = [];
      let dpr = 1;
      const resize = () => {
        const w = Math.max(1, el.clientWidth);
        const h = Math.max(1, el.clientHeight);
        dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
        lens.uniforms.uRes.value = [w * dpr, h * dpr];
        const aspect = w / h;
        viewW = w;
        viewH = h;
        lift = aspect < 0.85 ? 0.16 : 0;
        shift = -1;
        camera.aspect = aspect;
        camera.fov = FOV;
        camera.updateProjectionMatrix();
        const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        const base = START_POS.distanceTo(START_LOOK);
        pull = Math.max(1, 6.4 / (2 * base * tan * aspect));
        fog.near = 9 * pull;
        fog.far = 26 * pull;
        // Finish looking straight down with the die filling most of the frame.
        const span = DIE / 0.84;
        const d = span / 2 / (tan * Math.min(1, aspect));
        endPos.set(0, Y.dieTop + d, d * 0.02);
        const labels = latest.current.labels.current;
        for (let i = 0; i < BLOCKS.length; i++) widths[i] = labels[i]?.offsetWidth ?? 80;
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      // ---- Input ------------------------------------------------------------------
      const pointer = new THREE.Vector2();
      const look = new THREE.Vector2();
      const ndc = new THREE.Vector2();
      const ray = new THREE.Raycaster();
      let hover = -1;
      let pointerSeen = false;
      const pick = (e: PointerEvent | MouseEvent) => {
        const r = el.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        if (progressNow() < 0.8) return -1;
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObject(dieTop, false)[0];
        if (!hit?.uv) return -1;
        return blockAt(hit.uv.x, 1 - hit.uv.y);
      };
      const setHover = (i: number) => {
        if (i === hover) return;
        const labels = latest.current.labels.current;
        labels[hover]?.classList.remove("is-hot");
        hover = i;
        labels[hover]?.classList.add("is-hot");
        dieMat.uniforms.uHover.value = i;
        el.style.cursor = i >= 0 ? "pointer" : "";
      };
      const onMove = (e: PointerEvent) => {
        setHover(pick(e));
        if (e.pointerType === "mouse") {
          pointer.set(ndc.x, ndc.y);
          pointerSeen = true;
        }
      };
      const onLeave = () => {
        setHover(-1);
        pointer.set(0, 0);
      };
      const onClick = (e: MouseEvent) => {
        const i = pick(e);
        if (i >= 0) latest.current.onBlock(BLOCKS[i].id);
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("click", onClick);
      // Labels light their block too.
      const labelEnter = (i: number) => () => (dieMat.uniforms.uHover.value = i);
      const labelLeave = () => (dieMat.uniforms.uHover.value = hover);
      const labelHandlers = latest.current.labels.current.map((l, i) => {
        const enter = labelEnter(i);
        l?.addEventListener("pointerenter", enter);
        l?.addEventListener("focus", enter);
        l?.addEventListener("pointerleave", labelLeave);
        l?.addEventListener("blur", labelLeave);
        return { l, enter };
      });

      let visible = true;
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0 });
      io.observe(el);

      // ---- Run --------------------------------------------------------------------
      const progressNow = () => (latest.current.reducedMotion ? 1 : clamp01(latest.current.progress.current));
      const t0 = performance.now();
      let last = t0;
      let announced = false;
      const camPos = new THREE.Vector3();
      const lookAt = new THREE.Vector3();
      const startPos = new THREE.Vector3();
      const lampTarget = new THREE.Vector3();
      const v = new THREE.Vector3();
      const centers = BLOCKS.map((b) => {
        const r = blockRect(b);
        return {
          c: new THREE.Vector3(((r.x0 + r.x1) / 2 - 0.5) * DIE, Y.dieTop, ((r.y0 + r.y1) / 2 - 0.5) * DIE),
          a: new THREE.Vector3((r.x0 - 0.5) * DIE, Y.dieTop, 0),
          b: new THREE.Vector3((r.x1 - 0.5) * DIE, Y.dieTop, 0),
        };
      });
      const shown: boolean[] = BLOCKS.map(() => false);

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
        const motion = !latest.current.reducedMotion;
        const p = progressNow();

        // Opening: a slow dolly in while a light sweeps across the lid.
        const intro = motion ? ease(clamp01(t / 2.6)) : 1;
        const sweep = motion && !pointerSeen ? ease(clamp01((t - 0.2) / 2.4)) : 1;

        // The lid comes off.
        const lp = ease(clamp01((p - 0.05) / 0.3));
        lid.position.set(4.8 * lp * lp, LID_Y + 3.4 * lp, -1.6 * lp);
        lid.rotation.set(-0.55 * lp, 0, -0.8 * lp);
        lid.visible = lp < 0.999;

        // The camera dives toward the die and ends looking straight down at it.
        const e = ease(clamp01((p - 0.16) / 0.62));
        const free = 1 - e;
        look.lerp(pointer, 1 - Math.exp(-dt * 3));
        startPos.copy(START_POS).sub(START_LOOK).multiplyScalar(pull * (1 + 0.1 * (1 - intro))).add(START_LOOK);
        camPos.copy(startPos).lerp(endPos, e);
        lookAt.copy(START_LOOK).lerp(END_LOOK, e);
        camPos.x += (look.x * 0.6 + (motion ? Math.sin(t * 0.13) * 0.12 : 0)) * free;
        camPos.y += look.y * 0.3 * free;
        lookAt.x += look.x * 0.15 * free;
        camPos.x += look.x * 0.04 * e;
        camPos.z -= look.y * 0.04 * e;
        camera.position.copy(camPos);
        camera.lookAt(lookAt);
        const s = Math.round(lift * free * viewH);
        if (s !== shift) {
          shift = s;
          if (s) camera.setViewOffset(viewW, viewH, 0, s, viewW, viewH);
          else camera.clearViewOffset();
        }

        // The inspection lamp follows the pointer once it has moved.
        if (pointerSeen || !motion) lampTarget.set(look.x * 3.2, 2.5, -look.y * 2.2 + 0.4);
        else lampTarget.set(-3.6 + 6.4 * sweep, 2.6, 0.6 - sweep * 0.4);
        lampTarget.y += e * 1.6;
        // Overhead, the package falls back so the die is the brightest thing in frame.
        key.intensity = 1.7 * (1 - 0.4 * e);
        scene.environmentIntensity = 0.32 * (1 - 0.45 * e);
        lamp.intensity = 5 * (1 - 0.35 * e);
        lamp.position.lerp(lampTarget, pointerSeen ? 1 - Math.exp(-dt * 5) : 1);

        // Blocks power up in turn near the end.
        const on = dieMat.uniforms.uOn.value as number[];
        for (let i = 0; i < on.length; i++) on[i] = ease(clamp01((p - 0.7 - i * 0.008) / 0.07));
        dieMat.uniforms.uCam.value.copy(camera.position);
        dieMat.uniforms.uLight.value.copy(lamp.position);
        dieMat.uniforms.uKey.value.copy(key.position).normalize();
        dieMat.uniforms.uTime.value = t;

        lens.uniforms.uAmount.value = 7 * dpr * free;
        lens.uniforms.uFocus.value = 0.52 + lift * free; // follow the package up on tall screens
        lens.uniforms.uFade.value = motion ? 0.15 + 0.85 * intro : 1;

        composer.render(dt);

        // Labels sit on their blocks once the camera is overhead.
        const labels = latest.current.labels.current;
        const show = ease(clamp01((p - 0.84) / 0.1));
        const w = el.clientWidth;
        const h = el.clientHeight;
        for (let i = 0; i < BLOCKS.length; i++) {
          const l = labels[i];
          if (!l) continue;
          v.copy(centers[i].c).project(camera);
          const x = (v.x * 0.5 + 0.5) * w;
          const y = (-v.y * 0.5 + 0.5) * h;
          const ax = centers[i].a.clone().project(camera).x;
          const bx = centers[i].b.clone().project(camera).x;
          const bw = ((bx - ax) / 2) * w;
          const fits = bw >= (widths[i] || 80) + 6;
          const vis = show > 0.01 && fits;
          l.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
          l.style.opacity = vis ? String(show) : "0";
          if (vis !== shown[i]) {
            shown[i] = vis;
            l.tabIndex = vis ? 0 : -1;
            l.setAttribute("aria-hidden", vis ? "false" : "true");
            l.style.pointerEvents = vis ? "auto" : "none";
          }
        }

        if (!announced) {
          announced = true;
          latest.current.onReady();
        }
      };
      raf = requestAnimationFrame(frame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("click", onClick);
        for (const { l, enter } of labelHandlers) {
          l?.removeEventListener("pointerenter", enter);
          l?.removeEventListener("focus", enter);
          l?.removeEventListener("pointerleave", labelLeave);
          l?.removeEventListener("blur", labelLeave);
        }
        trash.forEach((x) => x.dispose());
        lead.dispose();
        finger.dispose();
        capBody.dispose();
        capEnd.dispose();
        bloom.dispose();
        composer.dispose();
        target.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    };

    start().catch(() => latest.current.onFail());
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={host} className="chip-gl" />;
}
