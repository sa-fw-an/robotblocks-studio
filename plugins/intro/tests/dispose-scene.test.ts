import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import { disposeScene } from '../film/dispose-scene';

test('freeing a scene frees every geometry, material and texture in it', () => {
  const texture = new THREE.Texture();
  const geometry = new THREE.BoxGeometry();
  const materials = [
    new THREE.MeshStandardMaterial({ map: texture }),
    new THREE.MeshBasicMaterial(),
  ];
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, materials), sprite);
  const scene = new THREE.Scene();
  scene.add(group);
  const freed = [texture, geometry, ...materials, sprite.geometry, sprite.material].map((part) =>
    vi.spyOn(part, 'dispose'),
  );

  disposeScene(scene);

  for (const spy of freed) expect(spy).toHaveBeenCalled();
});
