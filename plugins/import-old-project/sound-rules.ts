import type { BlockRule } from './block-rule';
import { asText, toIntervalId } from './old-values';

// The parts of an instrument made inside a timbre block.
const TIMBRE_RULES: Record<string, BlockRule> = {
  amsynth: { name: 'timbre.am-synth', slots: ['harmonicity'] },
  fmsynth: { name: 'timbre.fm-synth', slots: ['modulation'] },
  duosynth: { name: 'timbre.duo-synth', slots: ['rate', 'intensity'] },
  oscillator: { name: 'timbre.oscillator', slots: ['type', 'partials'] },
  partial: { name: 'timbre.partial', slots: ['weight'] },
  envelope: { name: 'timbre.envelope', slots: ['attack', 'decay', 'sustain', 'release'] },
  filter: { name: 'timbre.filter', slots: ['type', 'rolloff', 'frequency'] },
};

/** Keys, intervals, tone, ornaments, volume, drums and timbre parts, by old block name. Set key is in music-specials.ts. */
export const SOUND_RULES: Readonly<Record<string, BlockRule>> = {
  ...TIMBRE_RULES,
  movable: { name: 'music.movable-do', slots: ['on'] },
  interval: { name: 'music.scalar-interval', slots: ['steps'], mouths: ['do'] },
  semitoneinterval: { name: 'music.semitone-interval', slots: ['semitones'], mouths: ['do'] },
  definemode: { name: 'music.define-mode', slots: ['name'], mouths: ['do'] },
  modelength: { name: 'music.mode-length', isValue: true },
  currentmode: { name: 'music.current-mode', isValue: true },
  key: { name: 'music.key', isValue: true },
  currentinterval: { name: 'music.current-interval', isValue: true },
  intervalname: {
    name: 'music.interval-name',
    ownValue: 'interval',
    readOwnValue: (value) => toIntervalId(asText(value)),
    isValue: true,
  },
  settimbre: { name: 'music.set-instrument', slots: ['instrument'], mouths: ['do'] },
  vibrato: { name: 'music.vibrato', slots: ['intensity', 'rate'], mouths: ['do'] },
  tremolo: { name: 'music.tremolo', slots: ['rate', 'depth'], mouths: ['do'] },
  chorus: { name: 'music.chorus', slots: ['rate', 'delay', 'depth'], mouths: ['do'] },
  phaser: { name: 'music.phaser', slots: ['rate', 'octaves', 'base'], mouths: ['do'] },
  dis: { name: 'music.distortion', slots: ['amount'], mouths: ['do'] },
  harmonic: { name: 'timbre.weighted-partials', mouths: ['do'] },
  harmonic2: { name: 'music.harmonic', slots: ['harmonic'], mouths: ['do'] },
  newslur: { name: 'music.slur', slots: ['length'], mouths: ['do'] },
  newstaccato: { name: 'music.staccato', slots: ['length'], mouths: ['do'] },
  neighbor: { name: 'music.semitone-neighbour', slots: ['steps', 'value'], mouths: ['do'] },
  neighbor2: { name: 'music.neighbour', slots: ['steps', 'value'], mouths: ['do'] },
  crescendo: { name: 'music.crescendo', slots: ['change'], mouths: ['do'] },
  decrescendo: { name: 'music.decrescendo', slots: ['change'], mouths: ['do'] },
  setnotevolume: { name: 'music.set-master-volume', slots: ['volume'] },
  setnotevolume2: { name: 'music.set-volume', slots: ['volume'], mouths: ['do'] },
  setsynthvolume: { name: 'music.set-instrument-volume', slots: ['instrument', 'volume'] },
  setsynthvolume2: {
    name: 'music.instrument-volume-for',
    slots: ['instrument', 'volume'],
    mouths: ['do'],
  },
  // The old "set relative volume" makes the notes inside this many percent louder, as our accent does.
  articulation: { name: 'music.accent', slots: ['change'], mouths: ['do'] },
  setdrumvolume: { name: 'drums.set-drum-volume', slots: ['drum', 'volume'] },
  synthvolumefactor: { name: 'music.instrument-volume', slots: ['instrument'], isValue: true },
  setdefaultinstrument: { name: 'music.set-default-instrument', slots: ['instrument'] },
  setpanning: { name: 'music.set-pan', slots: ['pan'] },
  notevolumefactor: { name: 'music.volume', isValue: true },
  playdrum: { name: 'drums.play-drum', slots: ['drum'] },
  setdrum: { name: 'drums.set-drum', slots: ['drum'], mouths: ['do'] },
  mapdrum: { name: 'drums.map-pitch-to-drum', slots: ['drum'], mouths: ['do'] },
  playeffect: { name: 'drums.play-effect', slots: ['effect'] },
  playnoise: { name: 'drums.play-noise', slots: ['noise'] },
};
