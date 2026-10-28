import type { TemplateBlock, TemplateDefinition } from '@rbs/plugin-api';

// Copied from v3's palette macros (`makeMacro` in mbv3/js/blocks/RhythmBlocks.js, RhythmBlockPaletteBlocks.js,
// PitchBlocks.js and IntervalsBlocks.js). Slots left out keep the block's default, which is v3's value too.

// A 1/4 note holding one block, the way most of v3's note macros are built.
function quarterNoteWith(block: TemplateBlock): TemplateBlock {
  return { name: 'music.note', inside: { do: [block] } };
}

const SOL_4_NOTE = quarterNoteWith({ name: 'music.pitch' });

// v3's rhythm palette: note with sol 4, silence, and the "note value" variants.
const RHYTHM: TemplateDefinition[] = [
  { name: 'note', palette: 'rhythm', block: SOL_4_NOTE, insteadOf: 'music.note' },
  {
    name: 'rest',
    palette: 'rhythm',
    block: quarterNoteWith({ name: 'music.rest' }),
    insteadOf: 'music.rest',
  },
  {
    name: 'note-g4',
    palette: 'rhythm',
    block: quarterNoteWith({ name: 'music.pitch', slots: { pitch: { name: 'G', octave: 4 } } }),
  },
  { name: 'note-hertz', palette: 'rhythm', block: quarterNoteWith({ name: 'music.hertz' }) },
  {
    name: 'note-pitch-number',
    palette: 'rhythm',
    block: quarterNoteWith({ name: 'music.pitch-number' }),
  },
  { name: 'note-step', palette: 'rhythm', block: quarterNoteWith({ name: 'music.step-pitch' }) },
  {
    name: 'note-nth-modal-pitch',
    palette: 'rhythm',
    block: quarterNoteWith({ name: 'music.nth-modal-pitch' }),
  },
  {
    name: 'note-scale-degree',
    palette: 'rhythm',
    block: quarterNoteWith({ name: 'music.scale-degree' }),
  },
  {
    name: 'note-seconds',
    palette: 'rhythm',
    block: { name: 'music.note-seconds', inside: { do: [{ name: 'music.hertz' }] } },
    insteadOf: 'music.note-seconds',
  },
];

function rhythmOf(name: string, value: string): TemplateDefinition {
  return { name, palette: 'rhythm', block: { name: 'music.rhythm', slots: { count: 1, value } } };
}

// v3's rhythm block palette (shown on its Widgets palette): one note of each length, and tuplets.
const NOTE_LENGTHS: TemplateDefinition[] = [
  rhythmOf('whole-note', '1'),
  rhythmOf('half-note', '1/2'),
  rhythmOf('quarter-note', '1/4'),
  rhythmOf('eighth-note', '1/8'),
  rhythmOf('sixteenth-note', '1/16'),
  rhythmOf('thirty-second-note', '1/32'),
  rhythmOf('sixty-fourth-note', '1/64'),
  {
    name: 'tuplet',
    palette: 'rhythm',
    block: {
      name: 'music.tuplet',
      inside: {
        do: [
          { name: 'music.rhythm', slots: { count: 6, value: '1/16' } },
          { name: 'music.rhythm', slots: { count: 1, value: '1/4' } },
        ],
      },
    },
    insteadOf: 'music.tuplet',
  },
  {
    name: 'quintuplet',
    palette: 'rhythm',
    block: { name: 'music.simple-tuplet', slots: { count: 5 } },
  },
  {
    name: 'septuplet',
    palette: 'rhythm',
    block: { name: 'music.simple-tuplet', slots: { count: 7 } },
  },
];

function accidentalNote(name: string, holder: TemplateBlock): TemplateDefinition {
  const block = { ...holder, inside: { do: [SOL_4_NOTE] } };
  return { name, palette: 'pitch', block, insteadOf: holder.name };
}

// v3 counts scale steps from 0, so a fifth is 4 steps up and a down third 2 steps down.
function scalarStepsOf(name: string, steps: number): TemplateDefinition {
  return { name, palette: 'pitch', block: { name: 'music.scalar-transpose', slots: { steps } } };
}

// v3's pitch palette.
const PITCH: TemplateDefinition[] = [
  {
    name: 'pitch-g4',
    palette: 'pitch',
    block: { name: 'music.pitch', slots: { pitch: { name: 'G', octave: 4 } } },
  },
  accidentalNote('accidental', { name: 'music.accidental' }),
  accidentalNote('flat', { name: 'music.flat' }),
  accidentalNote('sharp', { name: 'music.sharp' }),
  {
    name: 'pitch-as',
    palette: 'pitch',
    block: {
      name: 'music.pitch-as',
      slots: { as: 'letter-class' },
      plugged: { pitch: { name: 'music.current-pitch' } },
    },
    insteadOf: 'music.pitch-as',
  },
  {
    name: 'midi',
    palette: 'pitch',
    block: { name: 'music.set-pitch-number-offset', slots: { pitch: { name: 'C', octave: -1 } } },
  },
  {
    name: 'octave',
    palette: 'pitch',
    block: { name: 'music.transpose', slots: { semitones: 12 } },
  },
  scalarStepsOf('unison', 0),
  scalarStepsOf('second', 1),
  scalarStepsOf('third', 2),
  scalarStepsOf('fourth', 3),
  scalarStepsOf('fifth', 4),
  scalarStepsOf('sixth', 5),
  scalarStepsOf('seventh', 6),
  scalarStepsOf('down-third', -2),
  scalarStepsOf('down-sixth', -5),
];

const MAJOR_SCALE_NUMBERS = [0, 2, 4, 5, 7, 9, 11];

// v3's intervals palette: define mode starts with the major scale as pitch numbers.
const INTERVALS: TemplateDefinition[] = [
  {
    name: 'define-mode',
    palette: 'intervals',
    block: {
      name: 'music.define-mode',
      inside: {
        do: MAJOR_SCALE_NUMBERS.map((number) => ({
          name: 'music.pitch-number',
          slots: { number },
        })),
      },
    },
    insteadOf: 'music.define-mode',
  },
];

/** Music's templates: v3's palette macros that our blocks can build (04 §11.2). */
export const MUSIC_TEMPLATES: TemplateDefinition[] = [
  ...RHYTHM,
  ...NOTE_LENGTHS,
  ...PITCH,
  ...INTERVALS,
];
