import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREE } from '../colors';
import { clamp01, smoothstep } from './easing';
import { addBackFaces } from './back-faces';

// A tree's leaves are flat cards, each with a picture of a whole spray of leaves or a pine branch on it.
const LEAF_CARDS = 210;
const CLUMPS = 11;
const LEAF_CARD_SIZE = 1.05;
const PINE_HEIGHT = 5.8;
const PINE_TIERS = 20;
const UP = new THREE.Vector3(0, 1, 0);

/** One kind of tree: its bare wood, and its leaves on cards. */
export type TreeShape = { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry };

function setColor(geometry: THREE.BufferGeometry, color: THREE.Color, light: number): void {
  const count = geometry.getAttribute('position').count;
  const colors = Array.from({ length: count }, () =>
    color.clone().multiplyScalar(light).toArray(),
  ).flat();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

// The cards are lit as one rounded crown, not as flat cards: every corner takes the crown's own direction.
function setNormal(geometry: THREE.BufferGeometry, direction: THREE.Vector3): void {
  const count = geometry.getAttribute('position').count;
  const normals = Array.from({ length: count }, () => direction.toArray()).flat();
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

function limb(from: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number) {
  const length = from.distanceTo(to);
  const geometry = new THREE.CylinderGeometry(thin, thick, length, 7);
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()),
  );
  geometry.translate(from.x, from.y, from.z);
  setColor(geometry, new THREE.Color(TREE.bark), 1);
  return geometry;
}

function finishLeaves(cards: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const leaves = mergeGeometries(cards);
  addBackFaces(leaves);
  return leaves;
}

/** A broadleaf tree: a trunk with limbs that reach into a crown made of rounded clumps of leaves. */
export function broadleafShape(random: () => number): TreeShape {
  const middle = new THREE.Vector3(0, 3.7 + random() * 0.5, 0);
  const reach = new THREE.Vector3(1.9 + random() * 0.4, 1.6 + random() * 0.4, 1.9 + random() * 0.4);
  const clumps = Array.from({ length: CLUMPS }, () => {
    const toward = new THREE.Vector3(random() * 2 - 1, random() * 1.7 - 0.7, random() * 2 - 1);
    return toward.normalize().multiplyScalar(0.62).multiply(reach).add(middle);
  });
  const fork = new THREE.Vector3(0, 2, 0);
  const wood = [
    limb(new THREE.Vector3(), fork, 0.24, 0.16),
    ...clumps.slice(0, 6).map((clump) => limb(fork, clump, 0.11, 0.03)),
  ];
  const cards = Array.from({ length: LEAF_CARDS }, (_unused, i) => {
    const clump = clumps[i % CLUMPS] ?? middle;
    const toward = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    toward.normalize();
    const spot = clump.clone().addScaledVector(toward, 0.55 + random() * 0.35);
    const size = LEAF_CARD_SIZE * (0.75 + random() * 0.5);
    const card = new THREE.PlaneGeometry(size, size);
    const facing = toward.clone().add(new THREE.Vector3(random() - 0.5, random(), random() - 0.5));
    card.rotateZ(random() * Math.PI * 2);
    card.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing.normalize()),
    );
    card.translate(spot.x, spot.y, spot.z);
    const outward = spot.clone().sub(middle).divide(reach);
    setNormal(card, toward.clone().multiplyScalar(0.5).add(outward).normalize());
    // Little light gets deep inside the crown or underneath it.
    const light =
      (0.5 + 0.5 * smoothstep(0.35, 1.1, outward.length())) *
      (0.7 + 0.3 * clamp01((outward.y + 1) / 2));
    setColor(card, new THREE.Color(TREE.leaf), light);
    return card;
  });
  return { wood: mergeGeometries(wood), leaves: finishLeaves(cards) };
}

/** A pine: a straight trunk and rings of drooping branches, shorter toward the top. */
export function pineShape(random: () => number): TreeShape {
  const cards: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < PINE_TIERS; tier++) {
    const up = tier / (PINE_TIERS - 1);
    const count = Math.round(9 - 4 * up);
    const length = 1.75 * (1 - up) ** 0.9 + 0.42;
    for (let i = 0; i < count; i++) {
      const branch = length * (0.8 + random() * 0.35);
      const card = new THREE.PlaneGeometry(branch * 0.9, branch);
      card.translate(0, branch / 2, 0);
      // Low branches hang down; the ones at the top reach up.
      card.rotateX(2.25 - 1.1 * up ** 2 + (random() - 0.5) * 0.25);
      const angle = ((i + random() * 0.6 + tier * 0.5) / count) * Math.PI * 2;
      card.rotateY(angle);
      card.translate(0, 1 + up * (PINE_HEIGHT - 1.2), 0);
      setNormal(card, new THREE.Vector3(Math.sin(angle), 0.6, Math.cos(angle)).normalize());
      setColor(card, new THREE.Color(TREE.needle), 0.6 + 0.35 * up + random() * 0.2);
      cards.push(card);
    }
  }
  const wood = limb(new THREE.Vector3(), new THREE.Vector3(0, PINE_HEIGHT * 0.92, 0), 0.17, 0.02);
  return { wood, leaves: finishLeaves(cards) };
}

/** A pine for the far forest: three crossed cards, each with a picture of the whole tree. */
export function farPineShape(): THREE.BufferGeometry {
  const cards = [0, 1, 2].map((i) => {
    const card = new THREE.PlaneGeometry(PINE_HEIGHT * 0.55, PINE_HEIGHT * 1.1);
    card.translate(0, PINE_HEIGHT * 0.5, 0);
    card.rotateY((i / 3) * Math.PI);
    setNormal(card, new THREE.Vector3(0, 0.8, 0.6));
    setColor(card, new THREE.Color(TREE.needle), 0.8);
    return card;
  });
  return finishLeaves(cards);
}
