import * as THREE from 'three';
import { expect, test } from 'vitest';
import { makeClouds } from '../film/clouds';
import { seeded } from '../film/land';

// Each cloud picture's pixels: how lit with the sun on the left and on the right, and how thick.
function pixelsOf(texture: THREE.Texture | null): { lit: number; thick: number }[] {
  if (!(texture instanceof THREE.DataTexture)) return [];
  const data = texture.image.data;
  if (!(data instanceof Uint8Array)) return [];
  return Array.from({ length: data.length / 4 }, (_unused, i) => ({
    lit: Math.max(data[i * 4] ?? 0, data[i * 4 + 1] ?? 0),
    thick: data[i * 4 + 3] ?? 0,
  }));
}

test("even a cloud's thinnest edge keeps some light, so no black rim shows round it", () => {
  const clouds = makeClouds(seeded(7));

  for (const material of clouds.materials) {
    const edges = pixelsOf(material.map).filter(({ thick }) => thick > 0 && thick < 60);
    expect(edges.length).toBeGreaterThan(100);
    const darkest = Math.min(...edges.map(({ lit }) => lit));
    expect(darkest).toBeGreaterThan(25);
  }
});

test('clouds fade out softly at their edges instead of stopping at a hard line', () => {
  const clouds = makeClouds(seeded(7));

  for (const material of clouds.materials) {
    const pixels = pixelsOf(material.map);
    const inBetween = pixels.filter(({ thick }) => thick > 10 && thick < 200).length;
    const solid = pixels.filter(({ thick }) => thick >= 200).length;
    expect(inBetween).toBeGreaterThan(solid / 2);
  }
});
