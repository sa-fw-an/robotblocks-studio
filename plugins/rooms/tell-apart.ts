import type { Asker } from './read-people';

/** Someone who waits, as the host sees them: another Ben who waits is "Ben (2)". */
export type ShownAsker = Asker & { label: string };

// Two names can differ only by letters that draw nothing.
function lookOf(name: string): string {
  return name.replace(/\p{Default_Ignorable_Code_Point}/gu, '');
}

function findLabel(name: string, takenLooks: ReadonlySet<string>): string {
  let label = name;
  for (let count = 2; takenLooks.has(lookOf(label)); count += 1)
    label = `${name} (${String(count)})`;
  return label;
}

/** Gives each person who waits a label of their own. A label stays with its person while others come and go. */
export function tellApart(askers: readonly Asker[], before: readonly ShownAsker[]): ShownAsker[] {
  const oldLabels = new Map(before.map(({ waiting, label }) => [waiting, label]));
  const stillHere = before.filter((old) => askers.some(({ waiting }) => waiting === old.waiting));
  const takenLooks = new Set(stillHere.map(({ label }) => lookOf(label)));
  return askers.map((asker) => {
    const label = oldLabels.get(asker.waiting) ?? findLabel(asker.name, takenLooks);
    takenLooks.add(lookOf(label));
    return { ...asker, label };
  });
}
