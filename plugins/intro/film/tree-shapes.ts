import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREE } from '../colors';
import { clamp01, smoothstep } from './easing';
import { fbm } from './noise';

const LEAF_MASSES = 12;

// Colours every point of a part: the part's colour times how much light `lightAt` says reaches that point.
function colorPoints(
  geometry: THREE.BufferGeometry,
  color: THREE.Color,
  lightAt: (point: THREE.Vector3) => number,
) {
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const light = lightAt(point.fromBufferAttribute(position, i));
    colors.push(color.r * light, color.g * light, color.b * light);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

// Paints a part of a tree: its colour darkens toward the bottom.
function paint(
  geometry: THREE.BufferGeometry,
  color: THREE.Color,
  centerY: number,
  radius: number,
) {
  return colorPoints(geometry, color, (point) => {
    const height = (point.y - centerY + radius) / (2 * radius);
    return 0.55 + 0.45 * clamp01(height);
  });
}

// One mass of leaves: a small sphere pushed in and out by fine noise, keeping smooth normals.
function leafMass(radius: number, seed: number): THREE.SphereGeometry {
  const sphere = new THREE.SphereGeometry(radius, 12, 9);
  const position = sphere.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const push = 1 + (fbm(point.x * 3 + seed, point.y * 3 + point.z * 2, 3) - 0.5) * 0.5;
    point.multiplyScalar(push);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  sphere.computeVertexNormals();
  return sphere;
}

// Colours a leaf mass: darker deep inside the crown and underneath, where little light gets in.
function shadeLeaves(geometry: THREE.BufferGeometry, color: THREE.Color, crown: Crown) {
  return colorPoints(geometry, color, (point) => {
    const outward = Math.hypot(
      point.x / crown.across,
      (point.y - crown.y) / crown.tall,
      point.z / crown.across,
    );
    const height = (point.y - crown.y + crown.tall) / (2 * crown.tall);
    return (0.35 + 0.65 * smoothstep(0.35, 1.05, outward)) * (0.7 + 0.3 * clamp01(height));
  });
}

function trunk(height: number): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.14, 0.24, height, 8);
  geometry.translate(0, height / 2, 0);
  return paint(geometry, new THREE.Color(TREE.bark), height / 2, height);
}

/** A broadleaf crown's shape: its middle's height, and how far it reaches across and up from there. */
type Crown = { y: number; across: number; tall: number };

/** A broadleaf tree: a trunk and a crown of many leaf masses, each a slightly different green. */
export function broadleafGeometry(random: () => number, seed: number): THREE.BufferGeometry {
  const crown = {
    y: 3.6 + random() * 0.4,
    across: 1.6 + random() * 0.4,
    tall: 1.4 + random() * 0.3,
  };
  const parts = [trunk(2.8)];
  for (let i = 0; i < LEAF_MASSES; i++) {
    const toward = new THREE.Vector3(random() * 2 - 1, random() * 1.6 - 0.6, random() * 2 - 1);
    toward.normalize().multiplyScalar(0.45 + 0.45 * random());
    const mass = leafMass(0.6 + random() * 0.45, seed + i * 3.1);
    mass.translate(
      toward.x * crown.across,
      crown.y + toward.y * crown.tall,
      toward.z * crown.across,
    );
    const green = new THREE.Color(TREE.leaf).offsetHSL(
      (random() - 0.5) * 0.04,
      0,
      (random() - 0.5) * 0.06,
    );
    parts.push(shadeLeaves(mass, green, crown));
  }
  return mergeGeometries(parts);
}

/** A pine: a short trunk and four cones, each smaller. */
export function pineGeometry(random: () => number): THREE.BufferGeometry {
  const needle = new THREE.Color(TREE.needle);
  const parts = [trunk(1.4)];
  for (let i = 0; i < 4; i++) {
    const radius = 1.4 - i * 0.28 + random() * 0.12;
    const height = 1.9 - i * 0.2;
    const cone = new THREE.ConeGeometry(radius, height, 11, 2);
    const y = 1.6 + i * 1.0;
    cone.translate((random() - 0.5) * 0.12, y, (random() - 0.5) * 0.12);
    parts.push(paint(cone, needle, y, height / 2));
  }
  return mergeGeometries(parts);
}
