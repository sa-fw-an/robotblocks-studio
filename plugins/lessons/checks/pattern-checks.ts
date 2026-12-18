import type { Project } from '@rbs/plugin-api';
import { callsOfEachStart } from './action-calls';
import { blocksNamed, slotText } from './project-walk';

// A new action is called `action`, then `action1`, `action2` and so on.
const DEFAULT_ACTION_NAME = 'action';
// Where the starter's pitches sit when a lesson doesn't list them.
const STARTER_OCTAVE = 4;

/** True when the calls follow the pattern, with any names that keep its shape: A A B A matches x x y x. */
export function matchesPattern(calls: readonly string[], pattern: readonly string[]): boolean {
  if (calls.length !== pattern.length) return false;
  const callOfName = new Map<string, string>();
  const nameOfCall = new Map<string, string>();
  for (const [index, name] of pattern.entries()) {
    const call = calls[index] ?? '';
    if (call === '') return false;
    if ((callOfName.get(name) ?? call) !== call) return false;
    if ((nameOfCall.get(call) ?? name) !== name) return false;
    callOfName.set(name, call);
    nameOfCall.set(call, name);
  }
  return true;
}

/** True when a Start stack calls the actions in the lesson's pattern. */
export function isPatternDone(project: Project, pattern: readonly string[]): boolean {
  const eachStart = callsOfEachStart(project, pattern.length);
  return eachStart.some((calls) => matchesPattern(calls, pattern));
}

/** True when a Start stack plays the pattern and then more calls after it. */
export function hasCreatedVariation(project: Project, pattern: readonly string[]): boolean {
  const eachStart = callsOfEachStart(project, pattern.length + 1);
  return eachStart.some(
    (calls) =>
      calls.length > pattern.length && matchesPattern(calls.slice(0, pattern.length), pattern),
  );
}

// Where a lesson starts from the default names, a new default name like `action3` is not a rename.
function isDefaultName(name: string, starterNames: readonly string[]): boolean {
  if (!starterNames.includes(DEFAULT_ACTION_NAME)) return false;
  if (!name.startsWith(DEFAULT_ACTION_NAME)) return false;
  return /^\d*$/.test(name.slice(DEFAULT_ACTION_NAME.length));
}

/** True when an action has a name of the learner's own, not one the lesson started with. */
export function hasRenamedActions(project: Project, starterNames: readonly string[]): boolean {
  return blocksNamed(project, ['logic.action']).some((id) => {
    const name = slotText(project, id, 'name') ?? '';
    return name !== '' && !starterNames.includes(name) && !isDefaultName(name, starterNames);
  });
}

function pitchOctaves(project: Project): number[] {
  return blocksNamed(project, ['music.pitch']).flatMap((id) => {
    const pitch = project.blocks[id]?.slots?.pitch;
    if (typeof pitch !== 'object' || pitch === null || !('octave' in pitch)) return [];
    return typeof pitch.octave === 'number' ? [pitch.octave] : [];
  });
}

function countEach(octaves: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const octave of octaves) counts.set(octave, (counts.get(octave) ?? 0) + 1);
  return counts;
}

// Adding or deleting a note changes how many notes there are, not where they sit. A note has moved
// when it lands in an octave the starter never used, or when one octave gains a note while another loses one.
function hasMovedOctave(now: readonly number[], starter: readonly number[]): boolean {
  const nowCounts = countEach(now);
  const starterCounts = countEach(starter);
  let hasGained = false;
  let hasLost = false;
  for (const [octave, count] of nowCounts) {
    const starterCount = starterCounts.get(octave);
    if (starterCount === undefined) return true;
    if (count > starterCount) hasGained = true;
  }
  for (const [octave, count] of starterCounts) {
    if ((nowCounts.get(octave) ?? 0) < count) hasLost = true;
  }
  return hasGained && hasLost;
}

/** True when a pitch moved to another octave than the starter had it in. */
export function hasChangedOctave(
  project: Project,
  starterOctaves: readonly number[] | undefined,
): boolean {
  const octaves = pitchOctaves(project);
  if (starterOctaves === undefined) return octaves.some((octave) => octave !== STARTER_OCTAVE);
  return hasMovedOctave(octaves, starterOctaves);
}
