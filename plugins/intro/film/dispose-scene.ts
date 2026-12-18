import * as THREE from 'three';

function disposeMaterial(material: unknown): void {
  if (!(material instanceof THREE.Material)) return;
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) value.dispose();
  }
  material.dispose();
}

/** Frees everything a scene, or a part of one, holds on the graphics card: every geometry, material and texture. */
export function disposeScene(scene: THREE.Object3D): void {
  scene.traverse((object) => {
    if ('geometry' in object && object.geometry instanceof THREE.BufferGeometry)
      object.geometry.dispose();
    if (!('material' in object)) return;
    const materials: unknown[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    materials.forEach(disposeMaterial);
  });
}
