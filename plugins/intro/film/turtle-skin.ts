import * as THREE from 'three';
import { TURTLE, TURTLE_SHADES } from '../colors';
import { smoothstep } from './easing';

const ACROSS = 90;
const AROUND = 60;
// How many scales there are in one unit of the turtle, and how far each is raised.
const SCALES_PER_UNIT = 0.4;
const SCALE_LIFT = 0.1;

const SEAM = new THREE.Color(TURTLE.skin);
const LIGHT = new THREE.Color(TURTLE_SHADES.scale);
const DARK = new THREE.Color(TURTLE_SHADES.scaleDark);

/** A soft, rounded part of the turtle: its reach along x, across y and up z, in the turtle's units. `taper`
    makes its far end thinner, and `bend` curves the far end back. */
type PartShape = { along: number; across: number; tall: number; taper?: number; bend?: number };

function hash(first: number, second: number, third: number): number {
  const wave = Math.sin(first * 127.1 + second * 311.7 + third * 74.7) * 43758.5453;
  return wave - Math.floor(wave);
}

// The scale a spot is on: how far it is from the seam, and a shade from 0 to 1 that the whole scale shares.
function scaleAt(spot: THREE.Vector3): { fromSeam: number; shade: number } {
  let nearest = Infinity;
  let second = Infinity;
  let shade = 0;
  const cell = spot.clone().floor();
  for (let i = 0; i < 27; i++) {
    const x = cell.x + (i % 3) - 1;
    const y = cell.y + (Math.floor(i / 3) % 3) - 1;
    const up = cell.z + Math.floor(i / 9) - 1;
    const far = Math.hypot(
      x + 0.8 * hash(x, y, up) - spot.x,
      y + 0.8 * hash(y, up, x + 9) - spot.y,
      up + 0.8 * hash(up, x, y + 5) - spot.z,
    );
    if (far < nearest) {
      second = nearest;
      nearest = far;
      shade = hash(x, up, y);
    } else if (far < second) second = far;
  }
  return { fromSeam: second - nearest, shade };
}

/** A part covered in dark green scales with pale seams between them, like a sea turtle's skin. */
export function scalyPart({ along, across, tall, taper = 0, bend = 0 }: PartShape): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(1, ACROSS, AROUND);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const point = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const far = point.x;
    const thin = 1 - taper * far;
    point.set(far * along, point.y * across * thin, point.z * tall * thin);
    const { fromSeam, shade } = scaleAt(spot.copy(point).multiplyScalar(SCALES_PER_UNIT));
    const raised = smoothstep(0.04, 0.2, fromSeam);
    const swell = 1 + (SCALE_LIFT * raised) / Math.min(across, tall);
    const back = (bend * (far + 1) ** 2) / 2;
    position.setXYZ(i, point.x, point.y * swell - back, point.z * swell);
    colors.push(...SEAM.clone().lerp(LIGHT.clone().lerp(DARK, shade), raised).toArray());
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.5,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const part = new THREE.Mesh(geometry, material);
  part.castShadow = true;
  return part;
}
