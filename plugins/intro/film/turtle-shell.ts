import * as THREE from 'three';
import { TURTLE, TURTLE_SHADES } from '../colors';
import { smoothstep } from './easing';
import { fbm } from './noise';

/** The shell's reach across, along and up, in the turtle's own units. */
export const SHELL = { across: 22, along: 26, tall: 14 };
const RINGS = 110;
const SPOKES = 260;
const RIM_PLATES = 22;
const BACK_PLATES = [0.72, 0.37, 0, -0.37, -0.72];
const SIDE_PLATES: readonly [number, number][] = [
  [0.5, 0.5],
  [0.58, 0.17],
  [0.58, -0.17],
  [0.5, -0.5],
];

type Plate = { x: number; y: number; color: THREE.Color };
const SEAM = new THREE.Color(TURTLE_SHADES.shellSeam);
const DEEP = new THREE.Color(TURTLE_SHADES.shellDeep);

// The plates of a real shell: a row down the back, a row on each side, and small ones round the rim. The
// shell is a circle 1 wide here; it is stretched to its size later.
function listPlates(): Plate[] {
  const top = new THREE.Color(TURTLE.shell);
  const rim = new THREE.Color(TURTLE_SHADES.shellRim);
  const back = BACK_PLATES.map((y) => ({ x: 0, y, color: top }));
  const sides = SIDE_PLATES.flatMap(([x, y]) => [
    { x, y, color: top },
    { x: -x, y, color: top },
  ]);
  const edge = Array.from({ length: RIM_PLATES }, (_unused, i) => {
    const angle = ((i + 0.5) / RIM_PLATES) * Math.PI * 2;
    return { x: Math.sin(angle) * 1.02, y: Math.cos(angle) * 1.02, color: rim };
  });
  return [...back, ...sides, ...edge];
}

// Which plate a spot is on, and how far it is from that plate's seam.
function plateAt(plates: Plate[], x: number, y: number): { plate: Plate; fromSeam: number } {
  let nearest = plates[0];
  let second = plates[1];
  if (nearest === undefined || second === undefined) throw new Error('A shell needs two plates');
  const far = (plate: Plate) => (plate.x - x) ** 2 + (plate.y - y) ** 2;
  if (far(second) < far(nearest)) [nearest, second] = [second, nearest];
  for (const plate of plates.slice(2)) {
    if (far(plate) < far(nearest)) [nearest, second] = [plate, nearest];
    else if (far(plate) < far(second)) second = plate;
  }
  const apart = Math.hypot(nearest.x - second.x, nearest.y - second.y);
  return { plate: nearest, fromSeam: (far(second) - far(nearest)) / (2 * apart) };
}

// A plate is raised above its seams and has faint growth rings, like a real one.
function plateLift(fromSeam: number): number {
  const rings = 0.05 * Math.sin(fromSeam * 130) * smoothstep(0.05, 0.09, fromSeam);
  return 1.2 * smoothstep(0.004, 0.05, fromSeam) + 0.9 * smoothstep(0.05, 0.3, fromSeam) + rings;
}

// Brighter in a plate's middle, with darker streaks toward its seams.
function plateColor(plate: Plate, fromSeam: number, x: number, y: number): THREE.Color {
  const streaks = fbm(x * 22 + 5, y * 22 + 9, 4);
  const color = plate.color.clone().lerp(DEEP, 0.75 * smoothstep(0.3, 0.75, streaks));
  color.lerp(DEEP, 0.45 * (1 - smoothstep(0.02, 0.16, fromSeam)));
  return SEAM.clone().lerp(color, smoothstep(0.008, 0.028, fromSeam));
}

function shellTriangles(): number[] {
  const corners: number[] = [];
  for (let ring = 0; ring < RINGS; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const inner = ring * (SPOKES + 1) + spoke;
      const outer = inner + SPOKES + 1;
      corners.push(inner, outer, inner + 1, inner + 1, outer, outer + 1);
    }
  }
  return corners;
}

/** The shell: a dome of raised plates with dark seams. The head end is +y, and up is +z. */
export function makeShell(): THREE.Mesh {
  const plates = listPlates();
  const positions: number[] = [];
  const colors: number[] = [];
  const outward = new THREE.Vector3();
  for (let ring = 0; ring <= RINGS; ring++) {
    const reach = Math.sin(((ring / RINGS) * Math.PI) / 2);
    const up = Math.sqrt(Math.max(0, 1 - reach * reach));
    for (let spoke = 0; spoke <= SPOKES; spoke++) {
      const angle = -(spoke / SPOKES) * Math.PI * 2;
      const x = Math.sin(angle) * reach;
      const y = Math.cos(angle) * reach;
      const { plate, fromSeam } = plateAt(plates, x, y);
      outward.set(x / SHELL.across, y / SHELL.along, up / SHELL.tall).normalize();
      outward.multiplyScalar(plateLift(fromSeam));
      positions.push(
        x * SHELL.across + outward.x,
        y * SHELL.along + outward.y,
        up * SHELL.tall + outward.z,
      );
      colors.push(...plateColor(plate, fromSeam, x, y).toArray());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(shellTriangles());
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.42,
    clearcoat: 0.7,
    clearcoatRoughness: 0.22,
  });
  const shell = new THREE.Mesh(geometry, material);
  shell.castShadow = true;
  return shell;
}
