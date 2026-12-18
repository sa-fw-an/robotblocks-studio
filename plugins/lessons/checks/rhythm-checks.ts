import type { BlockId, Project } from '@rbs/plugin-api';
import { calledActionNames } from './action-calls';
import { actionsHolding, blocksNamed, fractionIn, numberIn, slotText } from './project-walk';

const RHYTHM_BLOCKS = ['music.rhythm', 'music.simple-tuplet'];
// The drum the Rhythm Maker lesson starts with.
const STARTER_DRUM = 'snare';
// The 2-beat and 3-beat ripples the polyrhythm lesson starts with.
const STARTER_DIVISORS = [2, 3];

/** True when Start calls an action that holds rhythm blocks, as Save rhythms writes it. */
export function isRhythmMakerDone(project: Project): boolean {
  const rhythmActions = actionsHolding(project, RHYTHM_BLOCKS);
  return [...calledActionNames(project)].some((name) => rhythmActions.has(name));
}

/** True when a rhythm block plays something other than one whole note. */
export function hasChangedRhythmLength(project: Project): boolean {
  return blocksNamed(project, ['music.rhythm']).some((id) => {
    const slots = project.blocks[id]?.slots;
    const value = fractionIn(project, slots?.value);
    const isOneWhole = value?.top === 1 && value.bottom === 1;
    return numberIn(project, slots?.count) !== 1 || !isOneWhole;
  });
}

/** True when a set-drum block names another drum than the starter's snare. */
export function hasChangedDrumSound(project: Project): boolean {
  return blocksNamed(project, ['drums.set-drum']).some((id) => {
    const drum = slotText(project, id, 'drum');
    return drum !== undefined && drum !== '' && drum !== STARTER_DRUM;
  });
}

/** True when an action plays a drum, as Save drum machine writes it. */
export function hasSavedDrumMachine(project: Project): boolean {
  return actionsHolding(project, ['drums.play-drum']).size > 0;
}

// What a rhythm block divides the beat into: 3 for 1/3 notes, and the count of a simple tuplet.
function divisorOf(project: Project, id: BlockId): number | undefined {
  const slots = project.blocks[id]?.slots;
  if (project.blocks[id]?.name === 'music.simple-tuplet') return numberIn(project, slots?.count);
  return fractionIn(project, slots?.value)?.bottom;
}

// A whole note divides nothing, so 1 is left out.
function rhythmDivisors(project: Project): Set<number> {
  const divisors = blocksNamed(project, RHYTHM_BLOCKS).map((id) => divisorOf(project, id) ?? 1);
  return new Set(divisors.filter((divisor) => divisor > 1));
}

/** True when the project has rhythms in both 2 and 3. */
export function hasTwoAndThreeRhythms(project: Project): boolean {
  const divisors = rhythmDivisors(project);
  return STARTER_DIVISORS.every((divisor) => divisors.has(divisor));
}

/** True when a rhythm divides the beat into something other than 2 or 3. */
export function hasExtraDivisor(project: Project): boolean {
  return [...rhythmDivisors(project)].some((divisor) => !STARTER_DIVISORS.includes(divisor));
}
