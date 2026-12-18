import * as THREE from 'three';
import { expect, test } from 'vitest';
import { makeGrass } from '../film/grass';
import { seeded } from '../film/land';

// The blade's triangles, each as its three corners in drawing order.
function trianglesOf(geometry: THREE.BufferGeometry): string[] {
  const corners = Array.from(geometry.getIndex()?.array ?? []);
  const triangles: string[] = [];
  for (let i = 0; i < corners.length; i += 3) triangles.push(corners.slice(i, i + 3).join(','));
  return triangles;
}

test('a grass blade seen from behind keeps its upward light, so no blade shows as a black streak', () => {
  const [grass] = makeGrass(seeded(7), { value: 0 });
  if (grass === undefined) throw new Error('the field has grass');
  const triangles = trianglesOf(grass.geometry);

  expect(grass.material).toHaveProperty('side', THREE.FrontSide);
  for (const triangle of triangles) {
    const [first, second, third] = triangle.split(',');
    expect(triangles).toContain([first, third, second].join(','));
  }
});
