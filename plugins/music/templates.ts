import type { TemplateBlock, TemplateDefinition } from '@rbs/plugin-api';

// Slots left out keep the block's default.

// A 1/4 note holding one block, the way most note templates are built.
function quarterNoteWith(block: TemplateBlock): TemplateBlock {
  return { name: 'music.note', inside: { do: [block] } };
}

const SOL_4_NOTE = quarterNoteWith({ name: 'music.pitch' });

// The rhythm palette: note with sol 4, silence, and the "note value" variants.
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

// The rhythm block palette: one note of each length, and tuplets.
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

// Scale steps count from 0, so a fifth is 4 steps up and a down third 2 steps down.
function scalarStepsOf(name: string, steps: number): TemplateDefinition {
  return { name, palette: 'pitch', block: { name: 'music.scalar-transpose', slots: { steps } } };
}

// The pitch palette.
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
  // 50 cents is half a semitone, a quarter tone.
  {
    name: 'fifty-cents',
    palette: 'pitch',
    block: { name: 'music.transpose', slots: { semitones: 0.5 } },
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

// A named interval plugged in, so the block says its name and another can be picked.
function namedIntervalOf(interval: string): TemplateDefinition {
  const plugged = { semitones: { name: 'music.interval-name', slots: { interval } } };
  return {
    name: interval,
    palette: 'intervals',
    block: { name: 'music.semitone-interval', plugged },
  };
}

const MAJOR_SCALE_NUMBERS = [0, 2, 4, 5, 7, 9, 11];

// Two fourths above the root, a chord the chord block's list doesn't have.
const FOURTHS_CHORD = [0, 5, 10];

// The intervals palette: define mode starts with the major scale as pitch numbers, and define chord with a chord of fourths.
const INTERVALS: TemplateDefinition[] = [
  namedIntervalOf('major-3'),
  namedIntervalOf('perfect-5'),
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
  {
    name: 'define-chord',
    palette: 'intervals',
    block: {
      name: 'music.define-chord',
      inside: {
        do: FOURTHS_CHORD.map((semitones) => ({ name: 'music.chord-note', slots: { semitones } })),
      },
    },
    insteadOf: 'music.define-chord',
  },
];

// The dynamics, softest to loudest, as the volume their notes play at.
const DYNAMICS: readonly (readonly [string, number])[] = [
  ['ppp', 10],
  ['pp', 20],
  ['p', 30],
  ['mp', 40],
  ['mf', 50],
  ['f', 60],
  ['ff', 80],
  ['fff', 100],
];

// The volume palette: each dynamic is a set volume holder, so it changes the notes inside on any instrument.
const VOLUME: TemplateDefinition[] = DYNAMICS.map(([name, volume]) => ({
  name,
  palette: 'volume',
  block: { name: 'music.set-volume', slots: { volume } },
}));

/** Music's templates. */
export const MUSIC_TEMPLATES: TemplateDefinition[] = [
  ...RHYTHM,
  ...NOTE_LENGTHS,
  ...PITCH,
  ...INTERVALS,
  ...VOLUME,
];
