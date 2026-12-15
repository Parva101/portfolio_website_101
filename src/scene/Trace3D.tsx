import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { END, SERVICES, SPANS, START_YEAR, TODAY, timeAt, yearStart, type Span } from "../trace.ts";
import { fontsReady, poolTexture, printMono, printSpan, type Printed } from "./textures.ts";
import { tiltShift } from "./shaders.ts";

export type Trace3DProps = {
  progress: { current: number };
  labels: { current: (HTMLElement | null)[] };
  labelled: Span[];
  onSpan: (id: string) => void;
  reducedMotion: boolean;
  onReady: () => void;
  onFail: () => void;
};

// The waterfall lies on a gallery floor: time runs along +x and rows come
// toward the viewer along +z, so the root is furthest away and the newest
// spans are nearest, the way a trace reads top to bottom. Scroll moves a red
// playhead through time; bars fill with their service colour as it passes.
const SX = 0.55;
const RZ = 0.95;
const X = (t: number) => t * SX;
const Z = (row: number) => row * RZ;
const HEIGHT = [0.56, 0.44, 0.36, 0.3];
const DEPTH = 0.62;
const LIFT = 0.07;
const PLAY_END = 0.82;
const LABELS_AT = 0.86;
const LASER = "#e5242b";
const PAPER = "#f3f4f6";
const N = SPANS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

type Bar = {
  span: Span;
  row: number;
  h: number;
  x0: number;
  x1: number;
  z: number;
  /** Left edge of the name printed on the floor. */
  p0: number;
  hit: THREE.Mesh[];
  marker?: { dot: THREE.Mesh; ring: THREE.Mesh };
};

export default function Trace3D(props: Trace3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      await fontsReady();
      if (disposed || !host.current) return;
      try {
        cleanup = build(host.current, latest);
      } catch {
        latest.current.onFail();
      }
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={host} className="hero__canvas" />;
}

function build(host: HTMLDivElement, latest: { current: Trace3DProps }) {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  // Ask for the context ourselves, so a browser without WebGL 2 falls back to
  // the poster quietly instead of three logging an error first.
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touch ? 1.5 : 2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  host.appendChild(renderer.domElement);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER);
  const fog = new THREE.Fog(PAPER, 34, 110);
  scene.fog = fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xdde1e7, 1.55);
  const key = new THREE.DirectionalLight(0xfff3e4, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 80;
  scene.add(hemi, key, key.target);

  const disposables: { dispose: () => void }[] = [envTex, pmrem];
  const keep = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // ---- Floor, ruler and grid -------------------------------------------------
  // The floor is the page itself: the paper background, with only the shadows
  // drawn on it, so the scene meets the rest of the site without a seam.
  const floor = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(600, 600)),
    keep(new THREE.ShadowMaterial({ color: "#1c2431", opacity: 0.13 })),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const zNear = Z(N - 1) + 1.7;
  const zFar = Z(0) - 1.4;
  const gridMat = keep(new THREE.LineBasicMaterial({ color: "#c5cad2", transparent: true, opacity: 0.9 }));
  const tickMat = keep(new THREE.LineBasicMaterial({ color: "#a9aeb8", transparent: true, opacity: 0.9 }));
  const grid: number[] = [];
  const ticks: number[] = [];
  for (let y = START_YEAR + 1; y <= 2027; y++) {
    const x = X(yearStart(y));
    grid.push(x, 0.003, zNear, x, 0.003, zFar);
  }
  for (let m = 0; m <= END; m++) {
    const x = X(m);
    const long = (m + 3) % 12 === 0;
    ticks.push(x, 0.003, zNear, x, 0.003, zNear - (long ? 0.5 : 0.2));
  }
  ticks.push(X(0), 0.003, zNear, X(END), 0.003, zNear);
  const lines = (pts: number[], mat: THREE.Material) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineSegments(g, mat);
    scene.add(l);
    return l;
  };
  lines(grid, gridMat);
  lines(ticks, tickMat);

  const flat = (p: Printed, x: number, z: number, scale = 1) => {
    const m = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(p.w * scale, p.h * scale)),
      keep(new THREE.MeshBasicMaterial({ map: keep(p.texture), transparent: true, depthWrite: false })),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    m.renderOrder = 1;
    scene.add(m);
    return m;
  };

  for (let y = START_YEAR + 1; y <= 2027; y++) {
    const p = printMono(String(y), 44, "rgba(91, 96, 107, 0.95)", aniso);
    const x = X(yearStart(y)) + 0.12 + p.w / 2;
    flat(p, x, zNear + 0.42);
    for (const row of [12, 24, 36]) if (row < N) flat(printMono(String(y), 40, "rgba(138, 143, 153, 0.9)", aniso), x, Z(row) + 0.52);
  }

  // ---- Bars ---------------------------------------------------------------------
  // Two clipping planes share the playhead: the coloured part keeps x < play,
  // the clear pending part keeps x > play.
  const done = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const ahead = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const pool = keep(poolTexture());
  const coreMats = new Map<string, THREE.MeshPhysicalMaterial>();
  const poolMats = new Map<string, THREE.MeshBasicMaterial>();
  const coreMat = (color: string) => {
    let m = coreMats.get(color);
    if (!m) {
      m = keep(
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.4,
          metalness: 0,
          clearcoat: 0.55,
          clearcoatRoughness: 0.28,
          clippingPlanes: [done],
          clipShadows: true,
        }),
      );
      coreMats.set(color, m);
    }
    return m;
  };
  const poolMat = (color: string) => {
    let m = poolMats.get(color);
    if (!m) {
      m = keep(
        new THREE.MeshBasicMaterial({ color, map: pool, transparent: true, opacity: 0.26, depthWrite: false, clippingPlanes: [done] }),
      );
      poolMats.set(color, m);
    }
    return m;
  };
  // What the playhead has not reached yet is tinted glass in the span's colour.
  const shellMats = new Map<string, THREE.MeshStandardMaterial>();
  const edgeMats = new Map<string, THREE.LineBasicMaterial>();
  const shellMat = (color: string) => {
    let m = shellMats.get(color);
    if (!m) {
      m = keep(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.3,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
          clippingPlanes: [ahead],
          clipShadows: true,
        }),
      );
      shellMats.set(color, m);
    }
    return m;
  };
  const edgeMat = (color: string) => {
    let m = edgeMats.get(color);
    if (!m) {
      m = keep(new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.62, clippingPlanes: [ahead] }));
      edgeMats.set(color, m);
    }
    return m;
  };
  const boxEdges = keep(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)));
  const markerDot = keep(new THREE.CircleGeometry(0.075, 24));
  const markerRing = keep(new THREE.RingGeometry(0.085, 0.11, 32));
  const laserMat = keep(new THREE.MeshBasicMaterial({ color: LASER }));
  const futures: THREE.LineSegments[] = [];
  const markers: { dot: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];

  const bars: Bar[] = [];
  const hits: THREE.Mesh[] = [];

  SPANS.forEach((s, row) => {
    const color = SERVICES[s.service].color;
    const h = HEIGHT[Math.min(3, s.depth)];
    const z = Z(row);
    const y = LIFT + h / 2;

    // Floor print: the name, then the dates, ending just before the bar.
    const size = s.depth <= 1 ? 46 : s.depth === 2 ? 41 : 37;
    const print = printSpan(s.name, s.when, size, s.depth <= 1, aniso);
    const x0 = X(s.from);
    const p0 = x0 - 0.28 - print.w;
    flat(print, p0 + print.w / 2, z);

    const dashed = (from: number, to: number) => {
      const w = X(to) - X(from);
      const l = new THREE.LineSegments(
        boxEdges,
        keep(new THREE.LineDashedMaterial({ color: s.service === "root" ? "#15171c" : color, dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.8 })),
      );
      l.scale.set(w, h, DEPTH);
      l.position.set(X(from) + w / 2, y, z);
      l.computeLineDistances();
      l.visible = false;
      scene.add(l);
      futures.push(l);
      return l;
    };

    if (s.status === "pending") {
      const l = dashed(s.from, s.to);
      const box = new THREE.Mesh(keep(new THREE.BoxGeometry(X(s.to) - X(s.from), h, DEPTH)), keep(new THREE.MeshBasicMaterial({ visible: false })));
      box.position.copy(l.position);
      box.userData.bar = bars.length;
      scene.add(box);
      bars.push({ span: s, row, h, x0, x1: X(s.to), z, p0, hit: [box] });
      hits.push(box);
      return;
    }

    const endT = s.status === "running" ? TODAY : s.to;
    const w = Math.max(0.33, X(endT) - x0);
    const geo = keep(new RoundedBoxGeometry(w, h, DEPTH, 3, Math.min(0.08, w / 3, h / 3)));
    const cx = x0 + w / 2;

    const tone = s.service === "root" ? "#2a2d35" : color;
    const core = new THREE.Mesh(geo, coreMat(tone));
    core.position.set(cx, y, z);
    core.castShadow = true;
    core.receiveShadow = true;
    const shell = new THREE.Mesh(geo, shellMat(tone));
    shell.position.copy(core.position);
    shell.castShadow = true;
    const edges = new THREE.LineSegments(boxEdges, edgeMat(tone));
    edges.scale.set(w, h, DEPTH);
    edges.position.copy(core.position);
    const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(w + 0.9, DEPTH + 0.9)), poolMat(color));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(cx, 0.002, z);
    scene.add(core, shell, edges, glow);

    const i = bars.length;
    core.userData.bar = i;
    shell.userData.bar = i;
    hits.push(core, shell);
    const bar: Bar = { span: s, row, h, x0, x1: x0 + w, z, p0, hit: [core, shell] };

    if (s.planned && s.planned > TODAY) dashed(TODAY, s.planned);
    if (s.status === "running") {
      const mat = keep(new THREE.MeshBasicMaterial({ color: LASER, transparent: true, opacity: 0.8, depthWrite: false }));
      const dot = new THREE.Mesh(markerDot, laserMat);
      const ring = new THREE.Mesh(markerRing, mat);
      for (const m of [dot, ring]) {
        m.rotation.x = -Math.PI / 2;
        m.position.set(x0 + w - 0.16, LIFT + h + 0.003, z);
        m.visible = false;
        scene.add(m);
      }
      bar.marker = { dot, ring };
      markers.push({ dot, ring, mat });
    }
    bars.push(bar);
  });

  // ---- Playhead -------------------------------------------------------------------
  const runLen = zNear - zFar;
  const zMid = (zNear + zFar) / 2;
  const sheet = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(runLen, 2.6)),
    keep(new THREE.MeshBasicMaterial({ color: LASER, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide })),
  );
  sheet.rotation.y = Math.PI / 2;
  sheet.position.set(0, 1.3, zMid);
  const floorLine = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.045, runLen)), laserMat);
  floorLine.rotation.x = -Math.PI / 2;
  floorLine.position.set(0, 0.005, zMid);
  const topLine = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(0.03, runLen)),
    keep(new THREE.MeshBasicMaterial({ color: LASER, transparent: true, opacity: 0.45, side: THREE.DoubleSide })),
  );
  topLine.rotation.set(-Math.PI / 2, 0, 0);
  topLine.position.set(0, 2.6, zMid);
  const handleShape = new THREE.Shape();
  handleShape.moveTo(-0.28, 0);
  handleShape.lineTo(0.28, 0);
  handleShape.lineTo(0, -0.42);
  handleShape.closePath();
  const handle = new THREE.Mesh(keep(new THREE.ShapeGeometry(handleShape)), laserMat);
  handle.rotation.x = -Math.PI / 2;
  handle.position.set(0, 0.006, zNear + 0.95);
  const playhead = new THREE.Group();
  playhead.add(sheet, floorLine, topLine, handle);
  scene.add(playhead);

  // Hover outline.
  const hoverBox = new THREE.LineSegments(boxEdges, keep(new THREE.LineBasicMaterial({ color: "#15171c" })));
  hoverBox.visible = false;
  scene.add(hoverBox);
  const tip = document.createElement("div");
  tip.className = "tip3d";
  tip.setAttribute("aria-hidden", "true");
  host.appendChild(tip);

  // ---- Post ------------------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const tilt = new ShaderPass(tiltShift);
  composer.addPass(tilt);
  composer.addPass(new OutputPass());

  // ---- Framing -----------------------------------------------------------------------
  let W = 1;
  let H = 1;
  type Pose = { pos: THREE.Vector3; look: THREE.Vector3; ox: number; oy: number };
  const newPose = (): Pose => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), ox: 0, oy: 0 });
  const introPose = newPose();
  const endPose = newPose();
  // What a shot has to keep in frame: every bar, its planned extension, and
  // (for the closing shot) the name printed beside it, plus the ruler.
  const extent = (prints: boolean, ruler: boolean, since = -Infinity) => {
    const pts: THREE.Vector3[] = [];
    for (const b of bars) {
      if (b.span.from < since) continue;
      const left = prints ? b.p0 : b.x0;
      const right = Math.max(b.x1, b.span.planned ? X(b.span.planned) : 0);
      const top = LIFT + b.h;
      pts.push(
        new THREE.Vector3(left, 0, b.z - DEPTH / 2),
        new THREE.Vector3(left, 0, b.z + DEPTH / 2),
        new THREE.Vector3(right, top, b.z - DEPTH / 2),
        new THREE.Vector3(right, 0, b.z + DEPTH / 2),
      );
    }
    if (ruler) pts.push(new THREE.Vector3(X(0), 0, zNear + 0.8), new THREE.Vector3(X(END), 0, zNear + 0.8));
    return pts;
  };
  const endPts = extent(true, true);
  // The opening shot holds the dense recent work; the long early spans run in
  // from the edge of the frame.
  const introPts = extent(false, false, 33);

  // The closest camera along `dir` whose picture of `pts` fits the space the
  // margins (pixels) leave; a view offset then centres the picture in it.
  const fitCam = new THREE.PerspectiveCamera(32, 1, 1, 600);
  const fit = (out: Pose, pts: THREE.Vector3[], dir: THREE.Vector3, l: number, r: number, t: number, b: number) => {
    dir.normalize();
    const centre = new THREE.Vector3();
    for (const p of pts) centre.add(p);
    centre.divideScalar(pts.length).setY(0);
    const spanX = 2 * (1 - (l + r) / W);
    const spanY = 2 * (1 - (t + b) / H);
    fitCam.fov = camera.fov;
    fitCam.aspect = W / H;
    fitCam.updateProjectionMatrix();
    const v = new THREE.Vector3();
    const bounds = [0, 0, 0, 0];
    const measure = (d: number) => {
      fitCam.position.copy(centre).addScaledVector(dir, d);
      fitCam.lookAt(centre);
      fitCam.updateMatrixWorld();
      bounds[0] = bounds[1] = Infinity;
      bounds[2] = bounds[3] = -Infinity;
      let behind = false;
      for (const p of pts) {
        v.copy(p).project(fitCam);
        if (v.z >= 1) behind = true;
        bounds[0] = Math.min(bounds[0], v.x);
        bounds[1] = Math.min(bounds[1], v.y);
        bounds[2] = Math.max(bounds[2], v.x);
        bounds[3] = Math.max(bounds[3], v.y);
      }
      return !behind && bounds[2] - bounds[0] <= spanX && bounds[3] - bounds[1] <= spanY;
    };
    let lo = 4;
    let hi = 500;
    for (let k = 0; k < 28; k++) {
      const d = (lo + hi) / 2;
      if (measure(d)) hi = d;
      else lo = d;
    }
    measure(hi);
    out.look.copy(centre);
    out.pos.copy(centre).addScaledVector(dir, hi);
    // Move the picture's centre to the centre of the free space.
    const cx = ((bounds[0] + bounds[2]) / 2 * 0.5 + 0.5) * W;
    const cy = (-(bounds[1] + bounds[3]) / 2 * 0.5 + 0.5) * H;
    out.ox = cx - (l + W - r) / 2;
    out.oy = cy - (t + H - b) / 2;
  };

  // Opening shot: the finished run, beside the headline.
  // Closing shot: the finished run, above the legend.
  const fitPoses = () => {
    const aspect = W / H;
    const portrait = aspect < 0.85;
    const wide = aspect >= 1.25;
    const legend = host.parentElement?.querySelector<HTMLElement>(".hero__end");
    const top = latest.current.reducedMotion ? 0.03 * H : 64;
    const hostTop = host.getBoundingClientRect().top;
    const bottom = legend ? H - (legend.getBoundingClientRect().top - hostTop) + 28 : 150;
    // A narrow screen cannot hold five years at a readable size, so it keeps
    // the recent work in frame, as the opening shot does.
    if (portrait) fit(endPose, introPts, new THREE.Vector3(-0.05, 1.9, 1), 0.03 * W, 0.03 * W, top + 0.04 * H, bottom);
    else fit(endPose, endPts, new THREE.Vector3(-0.07, 1.45, 1), 0.025 * W, 0.025 * W, top, bottom);
    // Where the headline and lede actually end: the text, not their boxes,
    // which are wider than the words in them.
    const intro = host.parentElement?.querySelector<HTMLElement>(".hero__intro");
    let textRight = 0.4 * W;
    if (intro) {
      const range = document.createRange();
      const left = host.getBoundingClientRect().left;
      textRight = 0;
      intro.querySelectorAll("h1, p").forEach((el) => {
        range.selectNodeContents(el);
        textRight = Math.max(textRight, range.getBoundingClientRect().right - left);
      });
    }
    if (wide) fit(introPose, introPts, new THREE.Vector3(-0.6, 0.78, 1), textRight + 0.01 * W, -0.04 * W, 0.08 * H, 0.1 * H);
    else fit(introPose, introPts, new THREE.Vector3(-0.3, 1.3, 1), 0.04 * W, 0.04 * W, (portrait ? 0.5 : 0.42) * H, 0.1 * H);
  };

  const resize = () => {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    tilt.uniforms.uRes.value = [W * pr, H * pr];
    fitPoses();
    const labels = latest.current.labels.current;
    for (let i = 0; i < latest.current.labelled.length; i++) {
      sizes[i] = [labels[i]?.offsetWidth ?? 120, labels[i]?.offsetHeight ?? 24];
    }
  };
  const sizes: [number, number][] = [];
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // ---- Pointer ----------------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerIn = false;
  let pointerMoved = false;
  let hovered = -1;
  let downAt: [number, number] | null = null;
  const toPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    tip.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
  };
  const pick = () => {
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(hits, false).find((h) => {
      // Ignore the clipped-away half of each bar.
      const i = h.object.userData.bar as number;
      const b = bars[i];
      if (b.span.status === "pending") return true;
      const isCore = h.object === b.hit[0];
      return isCore ? h.point.x <= playX + 0.01 : h.point.x >= playX - 0.01;
    });
    return hit ? (hit.object.userData.bar as number) : -1;
  };
  const onMove = (e: PointerEvent) => {
    toPointer(e);
    pointerIn = true;
    pointerMoved = true;
  };
  const onLeave = () => {
    pointerIn = false;
    pointerMoved = true;
  };
  const onDown = (e: PointerEvent) => {
    downAt = [e.clientX, e.clientY];
    toPointer(e);
  };
  const onUp = (e: PointerEvent) => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 8 || progressNow() < 0.05) return;
    toPointer(e);
    const i = pick();
    if (i >= 0) latest.current.onSpan(bars[i].span.id);
  };
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointerup", onUp);

  const onLost = (e: Event) => {
    e.preventDefault();
    latest.current.onFail();
  };
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  // ---- Frame ----------------------------------------------------------------------------
  const progressNow = () => (latest.current.reducedMotion ? 1 : clamp01(latest.current.progress.current));
  let playX = 0;
  let zf = 0;
  let first = true;
  let last = performance.now();
  let visible = true;
  let shadowHalf = 0;
  let offX = -1;
  let offY = -1;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
  io.observe(host);

  const F = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const v = new THREE.Vector3();
  const accepted: [number, number, number, number][] = [];

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible && !first) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const motion = !latest.current.reducedMotion;
    const p = progressNow();
    const q = clamp01(p / PLAY_END);
    // The page opens on the finished run. The first stretch of scroll rewinds
    // the playhead to the start, so the replay begins where the run log does.
    const t = lerp(TODAY, timeAt(q), smooth(clamp01(p / 0.05)));
    playX = X(t);
    done.constant = playX;
    ahead.constant = -playX;
    playhead.position.x = playX;
    const e = smooth(clamp01((p - PLAY_END) / (1 - PLAY_END)));
    const finished = t >= TODAY - 0.01;

    // Follow the rows that are running at the playhead.
    let sum = 0;
    let n = 0;
    for (const b of bars) {
      const end = b.span.status === "running" ? TODAY : b.span.to;
      if (b.span.status !== "pending" && b.span.from <= t + 0.5 && t < end + 1) {
        sum += b.row;
        n++;
      }
    }
    const zTarget = Z(n ? sum / n : 0);
    zf = motion && !first ? zf + (zTarget - zf) * (1 - Math.exp(-dt * 4)) : zTarget;

    // Three shots: the opening overview, a camera that rides the playhead, and
    // the finished run. `a` blends the first into the second, `e` the second
    // into the third.
    const aspect = W / H;
    const portrait = aspect < 0.85;
    const kz = portrait ? 1.55 : aspect < 1.25 ? 1.25 : 1;
    const rise = smooth(q);
    const a = smooth(clamp01(p / 0.11));
    const wide = Math.max(1 - a, e);
    F.set(playX, 0.2, zf);
    look.set(playX - (portrait ? 0.6 : 1.6), 0.2, zf + 0.4);
    const dist = lerp(19, 23, rise) * kz;
    camPos.copy(look).addScaledVector(v.set(-0.42, lerp(0.92, 1.08, rise), 0.9).normalize(), dist);
    let ox = portrait ? 0 : -0.1 * W;
    let oy = (portrait ? 0.12 : 0.05) * H;
    camPos.lerp(introPose.pos, 1 - a);
    look.lerp(introPose.look, 1 - a);
    ox = lerp(introPose.ox, ox, a);
    oy = lerp(introPose.oy, oy, a);
    camPos.lerp(endPose.pos, e);
    look.lerp(endPose.look, e);
    ox = lerp(ox, endPose.ox, e);
    oy = lerp(oy, endPose.oy, e);
    if (motion && p < 0.05) camPos.x += Math.sin(now / 5200) * 0.012 * camPos.distanceTo(look);
    camera.position.copy(camPos);
    camera.lookAt(look);
    const sx = Math.round(ox);
    const sy = Math.round(oy);
    if (sx !== offX || sy !== offY) {
      offX = sx;
      offY = sy;
      if (sx || sy) camera.setViewOffset(W, H, sx, sy, W, H);
      else camera.clearViewOffset();
    }

    // Fog keeps its distance from the camera: depth while riding the playhead,
    // almost none on the wide shots.
    const d = camPos.distanceTo(look);
    fog.near = d * lerp(0.9, 1.5, wide);
    fog.far = d * lerp(2.5, 3.8, wide);

    // Light and shadows follow what the camera is looking at.
    key.target.position.copy(look);
    key.position.copy(look).add(v.set(-11, 17, 10));
    const half = Math.round(lerp(15, 36, wide));
    if (half !== shadowHalf) {
      shadowHalf = half;
      const c = key.shadow.camera;
      c.left = -half;
      c.right = half;
      c.top = half;
      c.bottom = -half;
      c.updateProjectionMatrix();
    }

    // Playhead: a sweep while playing, the "today" line once the run catches up.
    (sheet.material as THREE.MeshBasicMaterial).opacity = lerp(0.085, 0.03, e);
    (topLine.material as THREE.MeshBasicMaterial).opacity = lerp(0.45, 0.12, e);
    for (const f of futures) f.visible = finished;
    const pulse = motion ? (now / 1600) % 1 : 0.3;
    for (const m of markers) {
      m.dot.visible = finished;
      m.ring.visible = finished && motion;
      m.ring.scale.setScalar(1 + pulse * 1.6);
      m.mat.opacity = 0.8 * (1 - pulse);
    }

    // Tilt-shift focus sits on the playhead.
    camera.updateMatrixWorld();
    v.copy(F).project(camera);
    tilt.uniforms.uFocus.value = lerp(v.y * 0.5 + 0.5, 0.5, wide);
    tilt.uniforms.uBand.value = lerp(0.2, 0.4, wide);
    tilt.uniforms.uAmount.value = (touch ? 2.4 : 3.2) * renderer.getPixelRatio();

    // Hover.
    const interactive = p >= 0.05;
    if (pointerMoved) {
      pointerMoved = false;
      const i = pointerIn && interactive && !touch ? pick() : -1;
      if (i !== hovered) {
        const labels = latest.current.labels.current;
        const li = hovered >= 0 ? latest.current.labelled.findIndex((s) => s.id === bars[hovered].span.id) : -1;
        if (li >= 0) labels[li]?.classList.remove("is-hot");
        hovered = i;
        const lj = i >= 0 ? latest.current.labelled.findIndex((s) => s.id === bars[i].span.id) : -1;
        if (lj >= 0) labels[lj]?.classList.add("is-hot");
        host.style.cursor = i >= 0 ? "pointer" : "";
        if (i >= 0) {
          const b = bars[i];
          tip.textContent = `${b.span.name}  ${b.span.when}`;
          tip.classList.add("is-on");
        } else tip.classList.remove("is-on");
      }
    }
    if (hovered >= 0) {
      const b = bars[hovered];
      const w = b.x1 - b.x0;
      hoverBox.scale.set(w + 0.08, b.h + 0.08, DEPTH + 0.08);
      hoverBox.position.set(b.x0 + w / 2, LIFT + b.h / 2, b.z);
      hoverBox.visible = true;
    } else hoverBox.visible = false;

    composer.render(dt);

    // Labels for the finished run, placed by priority so they never overlap.
    const labels = latest.current.labels.current;
    const labelled = latest.current.labelled;
    const show = p >= LABELS_AT;
    accepted.length = 0;
    if (show) {
      const legend = host.parentElement?.querySelector<HTMLElement>(".hero__end");
      const hr = host.getBoundingClientRect();
      if (legend) {
        const r = legend.getBoundingClientRect();
        accepted.push([r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top]);
      }
      // The top bar covers the stage, except in the still layout.
      if (!latest.current.reducedMotion) accepted.push([0, 0, W, 60]);
    }
    let count = 0;
    for (let i = 0; i < labelled.length; i++) {
      const el = labels[i];
      if (!el) continue;
      let ok = false;
      if (show && count < (touch ? 8 : 40)) {
        const b = bars.find((x) => x.span.id === labelled[i].id);
        if (b) {
          v.set(b.x0 + 0.12, LIFT + b.h + 0.06, b.z).project(camera);
          const sx = (v.x * 0.5 + 0.5) * W;
          const sy = (-v.y * 0.5 + 0.5) * H;
          const [lw, lh] = sizes[i] ?? [120, 24];
          const r: [number, number, number, number] = [sx - 2, sy - lh - 8, sx + lw + 2, sy - 4];
          const inside = r[0] > 6 && r[2] < W - 6 && r[1] > 6 && r[3] < H - 6 && v.z < 1;
          const clear = inside && !accepted.some((a) => r[0] < a[2] && r[2] > a[0] && r[1] < a[3] && r[3] > a[1]);
          if (clear) {
            accepted.push(r);
            el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy - lh - 6)}px, 0)`;
            ok = true;
            count++;
          }
        }
      }
      el.style.opacity = ok ? "1" : "0";
      el.style.pointerEvents = ok ? "auto" : "none";
    }

    if (first) {
      first = false;
      latest.current.onReady();
    }
  };
  let raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    host.removeEventListener("pointermove", onMove);
    host.removeEventListener("pointerleave", onLeave);
    host.removeEventListener("pointerdown", onDown);
    host.removeEventListener("pointerup", onUp);
    renderer.domElement.removeEventListener("webglcontextlost", onLost);
    for (const d of disposables) d.dispose();
    target.dispose();
    composer.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    tip.remove();
  };
}
