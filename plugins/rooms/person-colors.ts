import type { Member } from './read-people';

// The numbers of the theme's colours for people.
const COLORS = [0, 1, 2, 3, 4, 5, 6, 7];

/** A person in the room with their colour: a number from 0, for the theme's colours for people. */
export type Person = Member & { color: number };

function leastUsedColor(used: readonly number[]): number {
  const counts = COLORS.map((color) => used.filter((other) => other === color).length);
  return counts.indexOf(Math.min(...counts));
}

/** Gives each new person the first colour the fewest others have. The people who were here `before` keep theirs. */
export function giveColors(before: readonly Person[], now: readonly Member[]): Person[] {
  const stayed = before.filter((person) => now.some(({ member }) => member === person.member));
  const colors = new Map(stayed.map(({ member, color }) => [member, color]));
  return now.map((person) => {
    const color = colors.get(person.member) ?? leastUsedColor([...colors.values()]);
    colors.set(person.member, color);
    return { ...person, color };
  });
}
