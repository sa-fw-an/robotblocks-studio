import type { Pass, Room } from './room-types.ts';

// The app's themes have this many colors for people.
const COLORS = [0, 1, 2, 3, 4, 5, 6, 7];

/** The color for someone who comes in: the one they had before while it is free, else the first one the fewest people here have. */
export function chooseColor(room: Room, pass: Pass): number {
  const people = new Map([...room.members.values()].map((member) => [member.pass, member.color]));
  // Another tab of someone who is already here.
  const ownColor = people.get(pass);
  if (ownColor !== undefined) return ownColor;
  const used = [...people.values()];
  const counts = COLORS.map((color) => used.filter((other) => other === color).length);
  const fewest = Math.min(...counts);
  if (pass.lastColor !== undefined && counts[pass.lastColor] === fewest) return pass.lastColor;
  return counts.indexOf(fewest);
}
