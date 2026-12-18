import * as THREE from 'three';
import { TURTLE } from '../colors';

// The turtle plugin's picture made 3D, with its sizes copied, as plugins share only service types.
// One unit of that 64 x 80 top-down picture is SIZE world units; the turtle faces +Z, shell up +Y.
const SIZE = 0.05;
const INK_WIDTH = 1.25;
const SPHERE_DETAIL = { across: 32, around: 20 };

/** The turtle's parts that move. */
export type TurtleModel = {
  turtle: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group[];
  legs: { leg: THREE.Group; angle: number }[];
};

// The picture's (x, y) seen from above, to the turtle's own 3D place: y in the picture points to the tail.
const place = (x: number, y: number, height = 0) =>
  new THREE.Vector3(x * SIZE, height * SIZE, -y * SIZE);

// A rounded part, sized in picture units: across, tall and along. Its ink outline is a bigger back-side copy.
function part(
  material: THREE.Material,
  ink: THREE.Material,
  size: [number, number, number],
): THREE.Group {
  const [across, tall, along] = size;
  const geometry = new THREE.SphereGeometry(1, SPHERE_DETAIL.across, SPHERE_DETAIL.around);
  const fill = new THREE.Mesh(geometry, material);
  fill.scale.set(across * SIZE, tall * SIZE, along * SIZE);
  fill.castShadow = true;
  const outline = new THREE.Mesh(geometry, ink);
  outline.scale.set(
    (across + INK_WIDTH) * SIZE,
    (tall + INK_WIDTH) * SIZE,
    (along + INK_WIDTH) * SIZE,
  );
  const group = new THREE.Group();
  group.add(outline, fill);
  return group;
}

// The faint hexagon on the shell, lying on its dome.
function hexagonMark(): THREE.Mesh {
  const corners = [
    [0, -12],
    [9, -6],
    [9, 5],
    [0, 11],
    [-9, 5],
    [-9, -6],
  ];
  const onDome = corners.map(([x = 0, y = 0]) => {
    const across = x / 22;
    const along = (y - 4) / 25;
    return place(x, y, 10 * Math.sqrt(Math.max(0, 1 - across * across - along * along)) + 0.3);
  });
  const path = new THREE.CatmullRomCurve3(onDome, true, 'catmullrom', 0);
  const color = new THREE.Color(TURTLE.shell).lerp(new THREE.Color(TURTLE.ink), 0.35);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  return new THREE.Mesh(new THREE.TubeGeometry(path, 60, 1 * SIZE, 6, true), material);
}

function makeShell(ink: THREE.Material): THREE.Group {
  const shell = part(
    new THREE.MeshStandardMaterial({ color: TURTLE.shell, roughness: 0.55 }),
    ink,
    [22, 10, 25],
  );
  shell.position.copy(place(0, 4));
  const mark = hexagonMark();
  mark.position.copy(place(0, -4));
  shell.add(mark);
  return shell;
}

function makeEye(x: number): THREE.Group {
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(2.4 * SIZE, 16, 12),
    new THREE.MeshStandardMaterial({ color: TURTLE.ink, roughness: 0.3 }),
  );
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.9 * SIZE, 10, 8),
    new THREE.MeshBasicMaterial({ color: TURTLE.shine }),
  );
  shine.position.copy(place(0.7, -1, 1.9));
  const eye = new THREE.Group();
  eye.add(pupil, shine);
  eye.position.copy(place(x, -3, 6.6));
  return eye;
}

/** The turtle: shell, head with two eyes, four flippers and a tail, each with its dark outline. */
export function makeTurtle(): TurtleModel {
  const ink = new THREE.MeshBasicMaterial({ color: TURTLE.ink, side: THREE.BackSide });
  const skin = new THREE.MeshStandardMaterial({ color: TURTLE.skin, roughness: 0.7 });
  const head = part(skin, ink, [10, 8, 11]);
  const eyes = [makeEye(-4.5), makeEye(4.5)];
  head.add(...eyes);
  head.position.copy(place(0, -28, 1));
  // The four oval flippers, turned like in the picture.
  const legs = [
    [-19, -12, -30],
    [19, -12, 30],
    [-17, 18, 35],
    [17, 18, -35],
  ].map(([x = 0, y = 0, turn = 0]) => {
    const leg = part(skin, ink, [11, 3, 6]);
    leg.position.copy(place(x, y, -5));
    leg.rotation.y = THREE.MathUtils.degToRad(turn);
    return { leg, angle: leg.rotation.y };
  });
  const tail = part(skin, ink, [3.5, 2.5, 6]);
  tail.position.copy(place(0, 29, -1));
  const body = new THREE.Group();
  body.add(...legs.map(({ leg }) => leg), tail, head, makeShell(ink));
  body.position.y = 0.42;
  const turtle = new THREE.Group();
  turtle.add(body);
  return { turtle, body, head, eyes, legs };
}

/** Poses the turtle: how awake it is (0 asleep, 1 awake), where its legs are in their step, and the time. */
export function poseTurtle(
  model: TurtleModel,
  awake: number,
  isWalking: boolean,
  seconds: number,
): void {
  const blink = Math.abs(Math.sin(seconds * 1.3)) > 0.995 ? 0.2 : 1;
  const open = awake * blink;
  model.eyes.forEach((eye) => {
    eye.scale.set(1, 0.3 + 0.7 * open, 0.25 + 0.75 * open);
  });
  model.head.position.z = (26 + 2 * awake) * SIZE;
  model.body.scale.y = 1 + (1 - awake) * 0.02 * Math.sin(seconds * 2.2);
  const stepPhase = seconds * 9;
  model.legs.forEach(({ leg, angle }, i) => {
    const pair = i === 0 || i === 3 ? 0 : Math.PI;
    leg.rotation.y = angle + (isWalking ? Math.sin(stepPhase + pair) * 0.35 : 0);
  });
}
