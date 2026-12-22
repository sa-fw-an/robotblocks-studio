import type * as THREE from 'three';

/** Adds each triangle once more, facing the other way, with the same normals. A two-sided material would turn
    the normals round on the back face instead, so a blade or leaf seen from behind would go black. */
export function addBackFaces(geometry: THREE.BufferGeometry): void {
  const front = Array.from(geometry.getIndex()?.array ?? []);
  const back: number[] = [];
  for (let i = 0; i < front.length; i += 3) {
    back.push(front[i] ?? 0, front[i + 2] ?? 0, front[i + 1] ?? 0);
  }
  geometry.setIndex([...front, ...back]);
}
