import type { PlainValue } from '@rbs/plugin-api';
import type { BlockRule } from './block-rule';
import { asText } from './old-values';

function toPitchFormat(value: PlainValue | undefined): PlainValue {
  const format = asText(value).toLowerCase();
  if (format === 'pitch in hertz') return 'hertz';
  return format.replace(/\s+/g, '-');
}

/** Rhythm, meter and pitch, by old block name. */
export const MUSIC_RULES: Readonly<Record<string, BlockRule>> = {
  newnote: { name: 'music.note', slots: ['value'], mouths: ['do'] },
  rest2: { name: 'music.rest' },
  // The old note shortcuts are a rhythm of one note.
  wholeNote: { name: 'music.rhythm', fixed: { count: 1, value: 1 } },
  halfNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/2' } },
  quarterNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/4' } },
  eighthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/8' } },
  sixteenthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/16' } },
  thirtysecondNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/32' } },
  sixtyfourthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/64' } },
  // Unlike the older rhythm, rhythm2 gives a note value, like 1/8.
  rhythm2: { name: 'music.rhythm', slots: ['count', 'value'] },
  // The old palette's triplet, quintuplet and septuplet blocks are saved as this one, with their count.
  stuplet: { name: 'music.simple-tuplet', slots: ['count', 'value'] },
  // Unlike tuplet2, tuplet4 gives the one note value all its notes fit into.
  tuplet4: { name: 'music.tuplet', slots: ['value'], mouths: ['do'] },
  skipnotes: { name: 'music.skip-notes', slots: ['every'], mouths: ['do'] },
  rhythmicdot2: { name: 'music.dot', slots: ['dots'], mouths: ['do'] },
  rhythmicdot: { name: 'music.dot', mouths: ['do'], fixed: { dots: 1 } },
  tie: { name: 'music.tie', mouths: ['do'] },
  multiplybeatfactor: { name: 'music.multiply-note-value', slots: ['factor'], mouths: ['do'] },
  newswing2: { name: 'music.swing', slots: ['amount', 'value'], mouths: ['do'] },
  duplicatenotes: { name: 'music.duplicate', slots: ['times'], mouths: ['do'] },
  backward: { name: 'music.backward', mouths: ['do'] },
  meter: { name: 'music.set-meter', slots: ['beats', 'value'] },
  pickup: { name: 'music.pickup', slots: ['length'] },
  setbpm3: { name: 'music.set-tempo', slots: ['bpm', 'beat-value'] },
  setmasterbpm2: { name: 'music.master-tempo', slots: ['bpm', 'beat-value'] },
  setbpm: { name: 'music.tempo-for', slots: ['bpm'], mouths: ['do'] },
  // The old "every beat do" is labelled "on every note do": its action runs at each note.
  everybeatdo: { name: 'music.on-every-note', slots: ['action'] },
  everybeatdonew: { name: 'music.on-every-beat', slots: ['action'] },
  onbeatdo: { name: 'music.on-strong-beat', slots: ['beat', 'action'] },
  offbeatdo: { name: 'music.on-weak-beat', slots: ['action'] },
  drift: { name: 'music.free-time', mouths: ['do'] },
  hertz: { name: 'music.hertz', slots: ['hz'] },
  steppitch: { name: 'music.step-pitch', slots: ['steps'] },
  pitchnumber: { name: 'music.pitch-number', slots: ['number'] },
  // Despite its name, the old scaledegree is the "nth modal pitch", counted from 0.
  scaledegree: { name: 'music.nth-modal-pitch', slots: ['number', 'octave'] },
  nthmodalpitch: { name: 'music.nth-modal-pitch', slots: ['number', 'octave'] },
  flat: { name: 'music.flat', mouths: ['do'] },
  sharp: { name: 'music.sharp', mouths: ['do'] },
  accidental: { name: 'music.accidental', slots: ['accidental'], mouths: ['do'] },
  settransposition: { name: 'music.transpose', slots: ['semitones'], mouths: ['do'] },
  setscalartransposition: { name: 'music.scalar-transpose', slots: ['steps'], mouths: ['do'] },
  register: { name: 'music.set-octave', slots: ['octaves'] },
  mynotevalue: { name: 'music.note-value', isValue: true },
  beatvalue: { name: 'music.beat-count', isValue: true },
  elapsednotes: { name: 'music.whole-notes-played', isValue: true },
  elapsednotes2: { name: 'music.notes-played', slots: ['value'], isValue: true },
  measurevalue: { name: 'music.bar-count', isValue: true },
  bpmfactor: { name: 'music.tempo', isValue: true },
  beatfactor: { name: 'music.beat-factor', isValue: true },
  currentpitch: { name: 'music.current-pitch', isValue: true },
  deltapitch: { name: 'music.delta-pitch', isValue: true },
  deltapitch2: { name: 'music.scalar-delta-pitch', isValue: true },
  number2pitch: { name: 'music.number-to-pitch', slots: ['number'], isValue: true },
  ytopitch: { name: 'music.y-to-pitch', slots: ['y'], isValue: true },
  currentmeter: { name: 'music.current-meter', isValue: true },
  number2octave: { name: 'music.number-to-octave', slots: ['number'], isValue: true },
  consonantstepsizeup: { name: 'music.consonant-step-up', isValue: true },
  consonantstepsizedown: { name: 'music.consonant-step-down', isValue: true },
  setratio: { name: 'music.ratio-transpose', slots: ['ratio'], mouths: ['do'] },
  // Doubly and ratio interval with an interval name plugged in are special rules (interval-blocks.ts).
  doubly: { name: 'music.doubly', slots: ['interval'], isValue: true },
  ratiointerval: { name: 'music.ratio-interval', slots: ['ratio'], mouths: ['do'] },
  intervalnumber: { name: 'music.interval-number', isValue: true },
  // The old counters and measures hold the blocks they measure, as ours with a mouth do.
  notecounter: { name: 'music.note-values-sum-inside', mouths: ['do'], isValue: true },
  notecounter2: { name: 'music.note-count-inside', mouths: ['do'], isValue: true },
  measureintervalsemitones: {
    name: 'music.measure-semitones-inside',
    mouths: ['do'],
    isValue: true,
  },
  measureintervalscalar: { name: 'music.measure-scalar-inside', mouths: ['do'], isValue: true },
  temperamentlength: { name: 'music.temperament-length', isValue: true },
  glide: { name: 'music.glide', slots: ['length'], mouths: ['do'] },
  // Inside a 1/16 slur or a 1/32 staccato, the old factors give 16 and 32, as ours do.
  slurfactor: { name: 'music.slur-factor', isValue: true },
  staccatofactor: { name: 'music.staccato-factor', isValue: true },
  outputtools: {
    name: 'music.pitch-as',
    slots: ['pitch'],
    ownValue: 'as',
    readOwnValue: toPitchFormat,
    isValue: true,
  },
};
