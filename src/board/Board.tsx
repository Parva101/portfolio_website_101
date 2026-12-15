import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { pieces, whiteVision, type Piece } from "./position";
import { pieceGeometry } from "./pieces";
import { makeFogMaterial, makeVisionTexture, writeVision } from "./fog";

export const FOG_HEX = "#E4E8EA";
const AMBER = new THREE.Color("#F2B33D");

export type BoardProps = {
  selected: string | null;
  onSelect: (id: string | null) => void;
  onHover: (piece: Piece | null) => void;
  reducedMotion: boolean;
};

const worldX = (file: number) => file - 3.5;
const worldZ = (rank: number) => 3.5 - rank;

export default function Board(props: BoardProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      shadows
      camera={{ position: [0, 7.4, 8.4], fov: 36, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onPointerMissed={() => props.onSelect(null)}
      aria-hidden="true"
    >
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ selected, onSelect, onHover, reducedMotion }: BoardProps) {
  const { camera, size, scene, gl, raycaster, pointer } = useThree();
  const fogColor = useMemo(() => new THREE.Color(FOG_HEX), []);
  const vision = useMemo(() => {
    const tex = makeVisionTexture();
    writeVision(tex, whiteVision(pieces));
    return tex;
  }, []);
  const seen = useMemo(() => whiteVision(pieces), []);

  const layers = useMemo(
    () =>
      [
        { y: 0.05, density: 0.88, seed: 0.0 },
        { y: 0.32, density: 0.66, seed: 3.1 },
        { y: 0.62, density: 0.5, seed: 7.7 },
        { y: 0.95, density: 0.36, seed: 12.4 },
        { y: 1.3, density: 0.22, seed: 19.2 },
      ].map((l) => {
        // The shader writes raw output, so hand it sRGB values to match the page.
        const m = makeFogMaterial(fogColor.clone().convertLinearToSRGB(), vision);
        m.uniforms.uDensity.value = l.density;
        m.uniforms.uSeed.value = l.seed;
        return { ...l, material: m };
      }),
    [fogColor, vision],
  );

  useEffect(() => {
    scene.background = fogColor;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
  }, [scene, gl, fogColor]);

  // Frame the board beside the headline: right on wide screens, up on narrow ones.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const { width: w, height: h } = size;
    const wide = w / h > 1.15;
    if (wide) cam.setViewOffset(w, h, -w * 0.16, h * 0.03, w, h);
    else cam.setViewOffset(w, h, 0, h * 0.14, w, h);
    // Narrow screens: widen the lens until all eight files fit across.
    const aspect = w / h;
    cam.fov = wide ? 36 : Math.min(72, 36 * Math.max(1, 1.0 / aspect) ** 0.8);
    cam.position.set(0, wide ? 10.8 : 11.5, wide ? 12 : 11.5);
    const dist = cam.position.length();
    scene.fog = new THREE.Fog(fogColor, dist * 0.85, dist * 1.9);
    cam.lookAt(0, 0, 0.2);
    cam.updateProjectionMatrix();
  }, [camera, size, scene, fogColor]);

  const pointerInside = useRef(false);
  useEffect(() => {
    const el = gl.domElement;
    const enter = () => (pointerInside.current = true);
    const leave = () => (pointerInside.current = false);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerdown", enter);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerdown", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, [gl]);

  const ground = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const cursor = useRef(new THREE.Vector2(99, 99));
  const camBase = useRef<THREE.Vector3 | null>(null);
  const start = useRef<number | null>(null);
  const blackRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (start.current === null) start.current = t;
    const since = t - start.current;
    const reveal = reducedMotion ? 1 : THREE.MathUtils.smoothstep(since, 0.5, 3.0);

    // Lamp follows the pointer across the board plane.
    let target = new THREE.Vector2(99, 99);
    if (pointerInside.current) {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(ground, hit)) target = new THREE.Vector2(hit.x, hit.z);
    }
    if (cursor.current.x > 50 || target.x > 50) cursor.current.copy(target);
    else cursor.current.lerp(target, 1 - Math.exp(-dt * 12));

    for (const l of layers) {
      const u = l.material.uniforms;
      u.uTime.value = reducedMotion ? 0 : t;
      u.uReveal.value = reveal;
      u.uCursor.value.copy(cursor.current);
    }

    // Black pieces show only where White can see, or under the lamp.
    blackRefs.current.forEach((mesh) => {
      if (!mesh) return;
      const p = mesh.userData.piece as Piece;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const d = cursor.current.distanceTo(new THREE.Vector2(worldX(p.file), worldZ(p.rank)));
      const lamp = 1 - THREE.MathUtils.smoothstep(d, 0.5, 1.5);
      const want = Math.max(seen[p.rank * 8 + p.file] ? reveal : 0, lamp);
      mat.opacity += (want - mat.opacity) * (1 - Math.exp(-dt * 8));
      mesh.visible = mat.opacity > 0.02;
    });

    // A slow drift and a little parallax, never more.
    if (!camBase.current) camBase.current = camera.position.clone();
    if (!reducedMotion) {
      const b = camBase.current;
      const px = pointerInside.current ? pointer.x : 0;
      const py = pointerInside.current ? pointer.y : 0;
      const goal = new THREE.Vector3(
        b.x + px * 0.5 + Math.sin(t * 0.15) * 0.25,
        b.y + py * 0.25,
        b.z,
      );
      camera.position.lerp(goal, 1 - Math.exp(-dt * 2));
      camera.lookAt(0, 0, 0.2);
    }
  });

  useEffect(() => {
    camBase.current = null;
  }, [size]);

  return (
    <>
      <hemisphereLight args={["#ffffff", "#8d99a3", 1.1]} />
      <directionalLight
        position={[4.5, 10, 5]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 4, -4]} intensity={0.5} color="#c9d6e0" />

      <BoardSurface />

      {pieces.map((p, i) => (
        <PieceMesh
          key={i}
          piece={p}
          selected={selected !== null && p.projectId === selected}
          onSelect={onSelect}
          onHover={onHover}
          refFor={(m) => {
            if (p.side === "b") blackRefs.current[i] = m;
          }}
        />
      ))}

      {layers.map((l, i) => (
        <mesh key={i} position={[0, l.y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10 + i}>
          <planeGeometry args={[40, 40]} />
          <primitive object={l.material} attach="material" />
        </mesh>
      ))}
    </>
  );
}

function BoardSurface() {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current!;
    const m = new THREE.Matrix4();
    const light = new THREE.Color("#D2D9DE");
    const dark = new THREE.Color("#7E8C97");
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const i = r * 8 + f;
        m.makeTranslation(worldX(f), -0.04, worldZ(r));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, (r + f) % 2 === 0 ? dark : light);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, 64]} receiveShadow>
        <boxGeometry args={[1, 0.08, 1]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[8.7, 0.3, 8.7]} />
        <meshStandardMaterial color="#4A5863" roughness={0.5} />
      </mesh>
    </group>
  );
}

function PieceMesh({
  piece,
  selected,
  onSelect,
  onHover,
  refFor,
}: {
  piece: Piece;
  selected: boolean;
  onSelect: (id: string | null) => void;
  onHover: (p: Piece | null) => void;
  refFor: (m: THREE.Mesh | null) => void;
}) {
  const white = piece.side === "w";
  const mesh = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const material = useMemo(
    () =>
      white
        ? new THREE.MeshStandardMaterial({ color: "#F4F6F7", roughness: 0.3, metalness: 0.02 })
        : new THREE.MeshStandardMaterial({
            color: "#1B2631",
            roughness: 0.22,
            metalness: 0.15,
            transparent: true,
            opacity: 0,
          }),
    [white],
  );

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const lift = white && (hover || selected) ? 0.12 : 0;
    m.position.y += (lift - m.position.y) * (1 - Math.exp(-dt * 10));
    if (white) {
      const glow = selected ? 0.55 : hover ? 0.3 : 0;
      material.emissive.lerp(AMBER, 1);
      material.emissiveIntensity += (glow - material.emissiveIntensity) * (1 - Math.exp(-dt * 10));
    }
  });

  return (
    <group position={[worldX(piece.file), 0, worldZ(piece.rank)]} rotation={[0, white ? 0 : Math.PI, 0]}>
      <mesh
        ref={(m) => {
          (mesh as React.MutableRefObject<THREE.Mesh | null>).current = m;
          if (m) m.userData.piece = piece;
          refFor(m);
        }}
        geometry={pieceGeometry(piece.kind)}
        material={material}
        castShadow
        renderOrder={white ? 0 : 1}
        onPointerOver={(e) => {
          if (!white && (material.opacity ?? 1) < 0.3) return;
          e.stopPropagation();
          setHover(true);
          onHover(piece);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          onHover(null);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          if (!white && material.opacity < 0.3) return;
          e.stopPropagation();
          onSelect(white ? piece.projectId! : "__fog");
        }}
      />
      {selected && (
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.4, 0.46, 48]} />
          <meshBasicMaterial color={AMBER} />
        </mesh>
      )}
    </group>
  );
}
