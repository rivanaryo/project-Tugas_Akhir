import { Suspense, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { cargoColors, type Dimensions } from './fleetProfile';
import type { PreviewPlacement, PreviewView } from './FleetWorkspaceParts';

const CM = 0.01;

interface SceneBox {
  box: PreviewPlacement['box'];
  x: number;
  y: number;
  z: number;
  colorIndex: number;
}

function toWorld(position: { x: number; y: number; z: number }, size: Dimensions, container: Dimensions) {
  return {
    px: (position.x + size.length_cm / 2 - container.length_cm / 2) * CM,
    py: (position.z + size.height_cm / 2) * CM,
    pz: (position.y + size.width_cm / 2 - container.width_cm / 2) * CM,
  };
}

function CargoBoxMesh({ item, container, selected, onSelect }: { item: SceneBox; container: Dimensions; selected: boolean; onSelect?: (id: string) => void }) {
  const [hovered, setHovered] = useState(false);
  const size = item.box.dimensions;
  const { px, py, pz } = toWorld(item, size, container);
  const color = cargoColors[item.colorIndex % cargoColors.length];
  return <group>
    <mesh
      position={[px, py, pz]}
      onClick={(event) => { event.stopPropagation(); onSelect?.(item.box.box_id); }}
      onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }}
    >
      <boxGeometry args={[size.length_cm * CM, size.height_cm * CM, size.width_cm * CM]} />
      <meshStandardMaterial color={color} transparent opacity={selected ? 0.95 : hovered ? 0.9 : 0.72} roughness={0.55} metalness={0.08} emissive={selected || hovered ? color : '#000000'} emissiveIntensity={selected ? 0.55 : hovered ? 0.3 : 0} />
    </mesh>
    {hovered && <Html position={[px, py + size.height_cm * CM / 2 + 0.08, pz]} center distanceFactor={6} zIndexRange={[10, 0]}><div className="fp-3d-tooltip"><strong>{item.box.box_id}</strong><span>{item.box.name}</span><small>{size.length_cm} × {size.width_cm} × {size.height_cm} cm</small></div></Html>}
  </group>;
}

function ContainerShell({ dimensions }: { dimensions: Dimensions }) {
  const l = dimensions.length_cm * CM;
  const w = dimensions.width_cm * CM;
  const h = dimensions.height_cm * CM;
  return <group position={[0, h / 2, 0]}>
    <mesh>
      <boxGeometry args={[l, h, w]} />
      <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.28} />
    </mesh>
    <lineSegments>
      <edgesGeometry args={[new THREE.BoxGeometry(l, h, w)]} />
      <lineBasicMaterial color="#38bdf8" />
    </lineSegments>
  </group>;
}

function CameraRig({ view, distance, targetY }: { view: PreviewView; distance: number; targetY: number }) {
  const { camera } = useThree();
  useEffect(() => {
    const positions: Record<PreviewView, [number, number, number]> = {
      iso: [distance * 0.85, distance * 0.62, distance * 0.85],
      top: [0.001, distance * 1.5, 0.001],
      side: [distance * 1.4, distance * 0.45, 0.001],
    };
    camera.position.set(...positions[view]);
    camera.lookAt(0, targetY, 0);
    camera.updateProjectionMatrix();
  }, [view, distance, targetY, camera]);
  return null;
}

export function CargoScene3D({ dimensions, view, placements = [], selectedId, onSelect }: { dimensions: Dimensions; view: PreviewView; placements?: PreviewPlacement[]; selectedId?: string; onSelect?: (id: string) => void }) {
  const maxDim = Math.max(dimensions.length_cm, dimensions.width_cm, dimensions.height_cm) * CM;
  const distance = Math.max(2.2, maxDim * 2.4);
  const targetY = dimensions.height_cm * CM / 2;
  const sceneBoxes: SceneBox[] = placements.map((placement, index) => ({ ...placement, colorIndex: index }));
  return <div className="fp-preview-3d">
    <Canvas camera={{ position: [distance * 0.85, distance * 0.62, distance * 0.85], fov: 42, near: 0.01, far: 200 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
      <color attach="background" args={['#0b1019']} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 8, 5]} intensity={1.1} />
      <directionalLight position={[-5, 4, -3]} intensity={0.35} />
      <Suspense fallback={null}>
        <ContainerShell dimensions={dimensions} />
        <Grid position={[0, -0.001, 0]} args={[10, 10]} cellSize={0.25} cellThickness={0.6} cellColor="#1e293b" sectionSize={1} sectionThickness={1} sectionColor="#334155" fadeDistance={12} fadeStrength={2.5} infiniteGrid />
        {sceneBoxes.map((item) => <CargoBoxMesh key={`${item.box.box_id}-${item.x}-${item.y}-${item.z}`} item={item} container={dimensions} selected={selectedId === item.box.box_id} onSelect={onSelect} />)}
      </Suspense>
      <CameraRig view={view} distance={distance} targetY={targetY} />
      <OrbitControls makeDefault enablePan enableZoom enableRotate target={[0, targetY, 0]} maxPolarAngle={Math.PI / 2.05} minDistance={0.4} maxDistance={distance * 4} />
    </Canvas>
    <div className="fp-3d-hint"><span>Seret untuk memutar · scroll untuk zoom · klik box untuk menyorot</span></div>
  </div>;
}
