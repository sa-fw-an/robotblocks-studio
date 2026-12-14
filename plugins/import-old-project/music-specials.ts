import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import type { BlockRule } from './block-rule';
import { ruleFor } from './block-rules';
import { applyRule, convertByRule, convertChain, placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';
import { convertPitch, convertToFrequency, randomPitchName, readPitchPair } from './pitch-blocks';

const SET_KEY_RULE: BlockRule = { name: 'music.set-key', slots: ['key', 'mode'] };
const TRANSPOSE_RULE: BlockRule = { name: 'music.transpose', slots: ['semitones'], mouths: ['do'] };
const SEMITONES_PER_OCTAVE = 12;
const MILLISECONDS = 1000;
// A note in seconds with no length given lasts half a second.
const DEFAULT_SECONDS = 0.5;

// A plugged block's slot value is an object, like { block: "b7" }.
function isPlugged(value: PlainValue | undefined): value is PlainObject {
  return isPlainObject(value);
}

// The old "pitch number" value is the current pitch as a number.
function currentPitchNumber(conversion: Conversion, block: OldBlock): Made {
  const id = ourId(block);
  addBlock(conversion, `${id}c`, { name: 'music.current-pitch' });
  addBlock(conversion, id, {
    name: 'music.pitch-as',
    slots: { pitch: { block: `${id}c` }, as: 'pitch-number' },
  });
  return { id, nextDock: null };
}

// The older rhythm block gives the note value as the bottom of a fraction: 8 means 1/8.
function rhythm(conversion: Conversion, block: OldBlock): Made {
  const [countDock = null, bottomDock = null, nextDock = null] = docksOf(block);
  const bottom = slotValue(conversion, bottomDock, '');
  const value = typeof bottom === 'number' ? (bottom === 1 ? 1 : `1/${String(bottom)}`) : '1/4';
  const slots: Record<string, PlainValue> = { value };
  const count = slotValue(conversion, countDock, '');
  if (count !== undefined) slots.count = count;
  addBlock(conversion, ourId(block), { name: 'music.rhythm', slots });
  return { id: ourId(block), nextDock };
}

// The old tuplet fits the notes inside into a number of notes of one value, like 1 × 1/8.
// Our tuplet's value is one fraction, so a worked-out count or value can't fit it.
function tuplet(conversion: Conversion, block: OldBlock): Made {
  const [countDock = null, bottomDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const count = slotValue(conversion, countDock, '');
  const bottom = slotValue(conversion, bottomDock, '');
  if (isPlugged(count) || isPlugged(bottom)) return placeholder(conversion, block, true);
  const isFixed = typeof count === 'number' && typeof bottom === 'number';
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.tuplet',
    slots: { value: isFixed ? `${String(count)}/${String(bottom)}` : '1/2' },
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

function withPitch(blockName: string, slotName: string, isPitchFirst: boolean): SpecialRule {
  return (conversion, block) => {
    const docks = docksOf(block);
    const pitchDocks = isPitchFirst ? docks.slice(0, 2) : docks.slice(1, 3);
    const pitch = readPitchPair(conversion, pitchDocks[0] ?? null, pitchDocks[1] ?? null);
    if (pitch === undefined) return placeholder(conversion, block, true);
    const slots: Record<string, PlainValue> = { [slotName]: pitch };
    if (!isPitchFirst) slots.temperament = slotValue(conversion, docks[0] ?? null, '') ?? 'equal';
    addBlock(conversion, ourId(block), { name: blockName, slots });
    return { id: ourId(block), nextDock: docks[isPitchFirst ? 2 : 3] ?? null };
  };
}

// A key worked out while running, like a number-to-pitch, is read as its pitch's letter name, like B♭.
function setKey(conversion: Conversion, block: OldBlock): Made {
  const made = applyRule(conversion, block, SET_KEY_RULE);
  const slots = conversion.blocks[ourId(block)]?.slots;
  const key = slots?.key;
  if (slots === undefined || !isPlugged(key)) return made;
  addBlock(conversion, ourId(block, 'k'), {
    name: 'music.pitch-as',
    slots: { pitch: key, as: 'alphabet' },
  });
  slots.key = { block: ourId(block, 'k') };
  return made;
}

// The old transpose takes part semitones, like the old 50 cents block's 0.5; ours takes whole ones,
// so a fixed part semitone moves the hertz by the same ratio instead.
function semitoneTranspose(conversion: Conversion, block: OldBlock): Made {
  const made = applyRule(conversion, block, TRANSPOSE_RULE);
  const ours = conversion.blocks[ourId(block)];
  const semitones = ours?.slots?.semitones;
  if (ours === undefined || typeof semitones !== 'number' || Number.isInteger(semitones)) {
    return made;
  }
  ours.name = 'music.ratio-transpose';
  ours.slots = { ratio: 2 ** (semitones / SEMITONES_PER_OCTAVE) };
  return made;
}

// Inside a pitch, the old plus joins a scale degree and an accidental, like 1♮; our pitch can't read that.
function plus(conversion: Conversion, block: OldBlock): Made {
  const docks = docksOf(block);
  const hasAccidental = docks.some(
    (dock) => findBlock(conversion, dock)?.name === 'accidentalname',
  );
  const rule = ruleFor(block.name);
  if (hasAccidental || rule === undefined) return placeholder(conversion, block, false);
  return applyRule(conversion, block, rule);
}

// The old note in milliseconds becomes our note in seconds.
function noteInMilliseconds(conversion: Conversion, block: OldBlock): Made {
  const [lengthDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const length = slotValue(conversion, lengthDock, '');
  let seconds: PlainValue = DEFAULT_SECONDS;
  if (typeof length === 'number') seconds = length / MILLISECONDS;
  if (isPlugged(length)) {
    addBlock(conversion, ourId(block, 's'), {
      name: 'logic.divide',
      slots: { left: length, right: MILLISECONDS },
    });
    seconds = { block: ourId(block, 's') };
  }
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.note-seconds',
    slots: { seconds },
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

/** The pitch, rhythm and key blocks that need more than a plain rule, by old block name. */
export const MUSIC_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  pitch: convertPitch,
  tofrequency: convertToFrequency,
  setkey2: setKey,
  settransposition: semitoneTranspose,
  mypitch: currentPitchNumber,
  rhythm,
  tuplet2: tuplet,
  settemperament: withPitch('music.set-temperament', 'base', false),
  setpitchnumberoffset: withPitch('music.set-pitch-number-offset', 'pitch', true),
  plus,
  plus2: plus,
  random: (conversion, block) =>
    randomPitchName(conversion, block) ?? convertByRule(conversion, block, false),
  osctime: noteInMilliseconds,
};
