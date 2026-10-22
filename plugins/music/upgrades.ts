import type { Project, ProjectSlotValue, UpgradeStep } from '@rbs/plugin-api';

// The old tuplet's defaults: 3 notes in the time of 2.
const OLD_TUPLET_NOTES = 3;
const OLD_TUPLET_IN_TIME_OF = 2;

function numberOr(value: ProjectSlotValue | undefined, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

// Version 1's tuplet multiplied each note inside by in-time-of ÷ notes, which is what multiply note value does.
// A plugged slot can't be worked out here, so it keeps its block and the default is used.
function upgradeOldTuplets(project: Project): void {
  for (const block of Object.values(project.blocks)) {
    const slots = block.slots ?? {};
    if (block.name !== 'music.tuplet' || !('notes' in slots || 'in-time-of' in slots)) continue;
    const notes = numberOr(slots.notes, OLD_TUPLET_NOTES);
    const inTimeOf = numberOr(slots['in-time-of'], OLD_TUPLET_IN_TIME_OF);
    if (typeof slots.notes !== 'object') delete slots.notes;
    if (typeof slots['in-time-of'] !== 'object') delete slots['in-time-of'];
    block.name = 'music.multiply-note-value';
    block.slots = { ...slots, factor: `${String(inTimeOf)}/${String(notes)}` };
  }
}

/** Music's upgrade steps, each tagged with the version it upgrades to (05 §8.1). */
export const upgrades: UpgradeStep[] = [{ to: 2, run: upgradeOldTuplets }];
