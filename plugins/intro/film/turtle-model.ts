import * as THREE from 'three';
import { TURTLE, TURTLE_SHADES } from '../colors';
import { smoothstep } from './easing';
import { SHELL, makeShell } from './turtle-shell';
import { scalyPart } from './turtle-skin';

// The turtle is built lying on its belly with its head at +y and up at +z, in its own units, then turned so
// it faces +z with its shell up, as the walk expects. One of its units is SIZE world units.
const SIZE = 0.05;
const BELLY_HEIGHT = 0.2;
const HEAD_OUT = 29;
const HEAD_ASLEEP = 25;

/** A flipper that turns at its hip; `side` is 1 on one side and -1 on the other. */
type Flipper = { hip: THREE.Group; side: number; isFront: boolean };

/** The turtle's parts that move. */
export type TurtleModel = {
  turtle: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group[];
  flippers: Flipper[];
};

function makeEye(side: number): THREE.Group {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 24, 18),
    new THREE.MeshPhysicalMaterial({ color: TURTLE.ink, roughness: 0.08, clearcoat: 1 }),
  );
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 8),
    new THREE.MeshBasicMaterial({ color: TURTLE.shine }),
  );
  shine.position.set(side * 1.3, 0.7, 1.25);
  const eye = new THREE.Group();
  eye.add(ball, shine);
  eye.position.set(side * 6, 2.6, 3);
  return eye;
}

function makeHead(eyes: THREE.Group[]): THREE.Group {
  const skull = scalyPart({ along: 9.5, across: 8, tall: 7, taper: 0.14 });
  skull.rotation.z = Math.PI / 2;
  const neck = scalyPart({ along: 9, across: 5.6, tall: 5 });
  neck.rotation.z = Math.PI / 2;
  neck.position.set(0, -8, -2);
  const head = new THREE.Group();
  head.add(skull, neck, ...eyes);
  head.position.set(0, HEAD_OUT, 8);
  return head;
}

// A flipper reaches out from its hip along x and bends back; the other side's is its mirror image.
function makeFlipper(side: number, isFront: boolean): Flipper {
  const flipper = isFront
    ? scalyPart({ along: 15, across: 5.8, tall: 2.4, taper: 0.28, bend: 7 })
    : scalyPart({ along: 9.5, across: 4.8, tall: 2.2, taper: 0.1, bend: 3 });
  flipper.position.x = isFront ? 11 : 6;
  const hip = new THREE.Group();
  hip.add(flipper);
  const mirror = new THREE.Group();
  mirror.add(hip);
  mirror.scale.x = side;
  mirror.position.set(side * (isFront ? 15 : 12), isFront ? 12 : -22, 4);
  return { hip, side, isFront };
}

function makeBelly(): THREE.Mesh {
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24),
    new THREE.MeshStandardMaterial({ color: TURTLE_SHADES.belly, roughness: 0.7 }),
  );
  belly.scale.set(SHELL.across * 0.95, SHELL.along * 0.95, 4);
  belly.position.set(0, -4, 5);
  return belly;
}

/** The turtle: a shell of plates, a scaly head with two eyes, four flippers and a tail. */
export function makeTurtle(): TurtleModel {
  const eyes = [makeEye(-1), makeEye(1)];
  const head = makeHead(eyes);
  const flippers = [1, -1].flatMap((side) => [makeFlipper(side, true), makeFlipper(side, false)]);
  const tail = scalyPart({ along: 5, across: 2.2, tall: 1.8, taper: 0.5 });
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(0, -31, 5);
  const shell = makeShell();
  shell.position.set(0, -4, 6);
  const parts = new THREE.Group();
  parts.add(shell, makeBelly(), head, tail);
  for (const { hip } of flippers) if (hip.parent !== null) parts.add(hip.parent);
  // Head from +y to +z, shell from +z to +y.
  parts.rotation.set(-Math.PI / 2, 0, Math.PI);
  parts.scale.setScalar(SIZE);
  const body = new THREE.Group();
  body.add(parts);
  body.position.y = BELLY_HEIGHT;
  const turtle = new THREE.Group();
  turtle.add(body);
  return { turtle, body, head, eyes, flippers };
}

/** Poses the turtle: how awake it is (0 asleep, 1 awake), whether it moves its flippers, and the time. */
export function poseTurtle(
  model: TurtleModel,
  awake: number,
  isMoving: boolean,
  seconds: number,
): void {
  const blink = Math.abs(Math.sin(seconds * 1.3)) > 0.995 ? 0.15 : 1;
  const open = awake * blink;
  for (const eye of model.eyes) eye.scale.set(0.8 + 0.2 * open, 1, 0.2 + 0.8 * open);
  model.head.position.y = HEAD_ASLEEP + (HEAD_OUT - HEAD_ASLEEP) * awake;
  model.head.rotation.x = 0.12 * awake * Math.sin(seconds * 1.1);
  // Slow breathing while it sleeps.
  model.body.scale.y = 1 + (1 - awake) * 0.025 * Math.sin(seconds * 2.2);
  const stroke = isMoving ? Math.sin(seconds * 5.5) : 0;
  // A quick push back and a slower reach forward, like a swimming turtle; the back flippers steer.
  const push = stroke * (0.75 + 0.25 * smoothstep(-1, 1, stroke));
  for (const { hip, isFront } of model.flippers) {
    hip.rotation.z = isFront ? 0.25 + 0.42 * push : -0.8 - 0.22 * push;
    hip.rotation.y = isFront ? -0.22 * push : 0;
  }
}
