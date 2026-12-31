import { expect, test } from 'vitest';
import { makeRandom, randomChanges } from './random-steps';
import type { Random } from './random-steps';
import { makeSmallProgram } from './test-setup';

function shareSmallProgram() {
  const { program } = makeSmallProgram();
  return { program, shared: program.share({ seq: 0, onWaiting: () => undefined }) };
}

type Person = ReturnType<typeof shareSmallProgram>;

const PEOPLE = 3;
const ROUNDS = 400;

type RoomStep = { from: Person; step: unknown };

function catchUp(person: Person, room: readonly RoomStep[]): void {
  const missed = room.slice(person.shared.seq());
  person.shared.receive(missed.map(({ from, step }) => ({ isMine: from === person, step })));
}

// As with the server: steps are taken only from an app that has every numbered step.
function send(person: Person, room: RoomStep[]): void {
  catchUp(person, room);
  const steps = person.shared.waiting().map((waiting) => structuredClone(waiting.step));
  room.push(...steps.map((made) => ({ from: person, step: made })));
}

// An app that was away too long takes the room's project, and puts its waiting steps back on top. It never heard
// whether the last ones it sent arrived, so some may come twice.
function joinAgain(person: Person, other: Person, room: readonly RoomStep[]): void {
  catchUp(other, room);
  person.shared = person.program.share({
    seq: other.shared.seq(),
    agreedText: other.shared.agreedText(),
    waiting: person.shared.waiting(),
    onWaiting: () => undefined,
  });
}

function editAtRandom({ program }: Person, id: string, random: Random): void {
  const action = random(8);
  if (action === 0) program.undo();
  else if (action === 1) program.redo();
  else {
    const changes = randomChanges({ project: program.read(), id, random });
    program.apply({ label: 'Edit', source: 'user', changes, focus: [] });
  }
}

function sharedParts({ program }: Person) {
  const { blocks, stacks, pluginData } = program.read();
  return { blocks, stacks, pluginData };
}

type Room = { people: Person[]; steps: RoomStep[]; away: Set<Person> };

// One person edits, sends, listens, loses the line or comes back.
function takeTurn({ people, steps, away }: Room, id: string, random: Random): void {
  const person = people[random(PEOPLE)];
  const other = people[random(PEOPLE)];
  if (person === undefined || other === undefined) return;
  const action = random(12);
  if (action >= 6) editAtRandom(person, id, random);
  else if (action === 0) away.add(person);
  else if (action === 1 && away.delete(person)) joinAgain(person, other, steps);
  else if (away.has(person)) return;
  else if (action < 4) send(person, steps);
  else catchUp(person, steps);
}

test.each([1, 2, 3, 4, 5])(
  'many edits, undos, redos and lost connections end up the same for all (%i)',
  (seed) => {
    const random = makeRandom(seed);
    const people = Array.from({ length: PEOPLE }, shareSmallProgram);
    const room: Room = { people, steps: [], away: new Set() };
    for (let round = 0; round < ROUNDS; round++) takeTurn(room, `n${String(round)}`, random);
    for (const person of people) send(person, room.steps);
    for (const person of people) catchUp(person, room.steps);

    const [first, ...others] = people.map(sharedParts);
    expect(room.steps.length).toBeGreaterThan(50);
    for (const other of others) expect(other).toEqual(first);
    for (const { program } of people) expect(program.check(program.save()).problems).toEqual([]);
  },
);
