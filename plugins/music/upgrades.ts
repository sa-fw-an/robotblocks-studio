import type { BlockId, Project, ProjectSlotValue, Stack, UpgradeStep } from '@rbs/plugin-api';

// The old tuplet's defaults: 3 notes in the time of 2.
const OLD_TUPLET_NOTES = 3;
const OLD_TUPLET_IN_TIME_OF = 2;
const OLD_SLOTS = ['notes', 'in-time-of'];
// How far right of its old stack a moved-out block lands, and the room between two of them.
// It is released, so it stays 300: an upgrade step must turn an old file the same way every time.
const MOVED_BLOCK_GAP = 300;

function numberOr(value: ProjectSlotValue | undefined, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

function findParentOf(project: Project, id: BlockId): BlockId | undefined {
  for (const [parentId, parent] of Object.entries(project.blocks)) {
    if (parent.next === id || Object.values(parent.inside ?? {}).includes(id)) return parentId;
  }
  return undefined;
}

// The project isn't repaired yet when upgrades run, so a loop of links is possible.
function findStackOf(project: Project, id: BlockId): Stack | undefined {
  const seen = new Set<BlockId>([id]);
  let top = id;
  let parent = findParentOf(project, top);
  while (parent !== undefined && !seen.has(parent)) {
    seen.add(parent);
    top = parent;
    parent = findParentOf(project, top);
  }
  return project.stacks.find((stack) => stack.top === top);
}

function pluggedId(value: ProjectSlotValue | undefined): BlockId | undefined {
  if (typeof value !== 'object' || value === null || !('block' in value)) return undefined;
  return typeof value.block === 'string' ? value.block : undefined;
}

// Multiply note value has no slot for these blocks, so each becomes its own stack beside the old one.
// Without a stack to stand beside, the block is left loose and repair-on-open moves it (05 §6).
function moveOutPluggedBlocks(
  project: Project,
  tupletId: BlockId,
  slots: Record<string, ProjectSlotValue>,
) {
  const stack = findStackOf(project, tupletId);
  let movedCount = 0;
  for (const slotName of OLD_SLOTS) {
    const plugged = pluggedId(slots[slotName]);
    if (plugged === undefined || stack === undefined) continue;
    const y = stack.y + movedCount * MOVED_BLOCK_GAP;
    project.stacks.push({ top: plugged, x: stack.x + MOVED_BLOCK_GAP, y });
    movedCount += 1;
  }
}

// Version 1's tuplet multiplied each note inside by in-time-of ÷ notes, which is what multiply note value does.
// A plugged slot can't be worked out here, so the default is used.
function upgradeOldTuplets(project: Project): void {
  for (const [id, block] of Object.entries(project.blocks)) {
    const slots = block.slots ?? {};
    if (block.name !== 'music.tuplet' || !OLD_SLOTS.some((slotName) => slotName in slots)) continue;
    const notes = numberOr(slots.notes, OLD_TUPLET_NOTES);
    const inTimeOf = numberOr(slots['in-time-of'], OLD_TUPLET_IN_TIME_OF);
    moveOutPluggedBlocks(project, id, slots);
    delete slots.notes;
    delete slots['in-time-of'];
    block.name = 'music.multiply-note-value';
    block.slots = { ...slots, factor: `${String(inTimeOf)}/${String(notes)}` };
  }
}

/** Music's upgrade steps, each tagged with the version it upgrades to (05 §8.1). */
export const upgrades: UpgradeStep[] = [{ to: 2, run: upgradeOldTuplets }];
