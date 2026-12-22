import { isList } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { BlockRule } from './block-rule';
import { applyRule } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';

/** One step of the old custom chord: scale steps and semitones above the root, or a rest. */
export type ChordStep = { steps: number; semitones: number } | 'rest';

const CUSTOM_CHORD = 'custom';
// The old app's own limit for a step.
const FURTHEST_STEP = 100;
const REST_MARK = '-';

function isStepNumber(value: PlainValue | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= FURTHEST_STEP;
}

function readStep(step: PlainValue): ChordStep | undefined {
  if (!isList(step)) return undefined;
  const [steps, semitones] = step;
  if (steps === REST_MARK) return 'rest';
  return isStepNumber(steps) && isStepNumber(semitones) ? { steps, semitones } : undefined;
}

/** The steps the old app saves on a chord name block for its custom chord, like `[[0, 0], [2, 0]]`. Empty when any step can't be read. */
export function readCustomChord(value: PlainValue | undefined): ChordStep[] {
  if (!isList(value)) return [];
  const steps = value.flatMap((step) => readStep(step) ?? []);
  return steps.length === value.length ? steps : [];
}

// A `define-chord` with a chord note, or a rest, for each step.
function addDefineChord(conversion: Conversion, block: OldBlock, chord: ChordStep[]): string {
  const stepId = (index: number) => ourId(block, `s${String(index)}`);
  chord.forEach((step, index) => {
    const made =
      step === 'rest' ? { name: 'music.rest' } : { name: 'music.chord-note', slots: step };
    addBlock(conversion, stepId(index), {
      ...made,
      ...(index + 1 < chord.length && { next: stepId(index + 1) }),
    });
  });
  const id = ourId(block, 'd');
  addBlock(conversion, id, {
    name: 'music.define-chord',
    slots: { name: CUSTOM_CHORD },
    inside: { do: stepId(0) },
  });
  return id;
}

// The old app keeps the custom chord on the chord name; ours is made by a block just before the one that plays it.
function withCustomChord(rule: BlockRule): SpecialRule {
  return (conversion, block): Made => {
    const chord = findBlock(conversion, docksOf(block)[0] ?? null)?.customChord ?? [];
    const made = applyRule(conversion, block, rule);
    const ours = conversion.blocks[ourId(block)];
    if (chord.length === 0 || ours === undefined) return made;
    ours.slots = { chord: CUSTOM_CHORD };
    const firstId = addDefineChord(conversion, block, chord);
    const defineChord = conversion.blocks[firstId];
    if (defineChord !== undefined) defineChord.next = ourId(block);
    return { ...made, firstId };
  };
}

/** The chord and arpeggio blocks, which may play the old custom chord, by old block name. */
export const CHORD_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  chordinterval: withCustomChord({ name: 'music.chord', slots: ['chord'], mouths: ['do'] }),
  arpeggio: withCustomChord({ name: 'music.arpeggio', slots: ['chord'], mouths: ['do'] }),
};
