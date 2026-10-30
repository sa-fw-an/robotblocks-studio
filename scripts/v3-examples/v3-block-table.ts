import type { Plain } from './read-v3-file.ts';
import { SENSORS_MEDIA_RULES } from './sensors-media-rules.ts';
import { SOUND_FILE_RULES } from './sound-file-rules.ts';
import { EXTRA_RULES } from './v3-extra-rules.ts';
import { asText, toIntervalId } from './v3-literals.ts';

/** How one v3 block becomes one of ours. v3 lists a block's docks as: arguments, then clamps, then the next block. */
export type BlockRule = {
  name: string;
  // Our slot for each v3 argument dock, in v3's order.
  slots?: string[];
  // Our mouth for each v3 clamp dock, in v3's order.
  mouths?: string[];
  // A Value or Yes/No block: it has no next dock.
  isValue?: boolean;
  // The slot that takes the v3 block's own value, like a named box's name.
  ownValue?: string;
  readOwnValue?: (value: Plain | undefined) => Plain;
  // Slot values our block needs that v3's block doesn't have as an argument.
  fixed?: Record<string, Plain>;
};

const TWO_NUMBERS = ['left', 'right'];

function toPitchFormat(value: Plain | undefined): Plain {
  const format = asText(value).toLowerCase();
  if (format === 'pitch in hertz') return 'hertz';
  return format.replace(/\s+/g, '-');
}

// Flow, actions, boxes, numbers and yes/no (11 §5.1, §7.1).
const LOGIC_RULES: Record<string, BlockRule> = {
  start: { name: 'logic.start', mouths: ['do'] },
  action: { name: 'logic.action', slots: ['name'], mouths: ['do'] },
  hat: { name: 'logic.action', slots: ['name'], mouths: ['do'] },
  nameddo: { name: 'logic.do', ownValue: 'name' },
  do: { name: 'logic.do', slots: ['name'] },
  stack: { name: 'logic.do', slots: ['name'] },
  calc: { name: 'logic.calc', slots: ['name'], isValue: true },
  namedcalc: { name: 'logic.calc', ownValue: 'name', isValue: true },
  namedarg: { name: 'logic.input', ownValue: 'number', readOwnValue: Number, isValue: true },
  arg: { name: 'logic.input', slots: ['number'], isValue: true },
  return: { name: 'logic.return', slots: ['value'] },
  dispatch: { name: 'logic.broadcast', slots: ['name'] },
  storein: { name: 'logic.set', slots: ['name', 'value'] },
  storein2: { name: 'logic.set', ownValue: 'name', slots: ['value'] },
  namedbox: { name: 'logic.get', ownValue: 'name', isValue: true },
  box: { name: 'logic.get', slots: ['name'], isValue: true },
  repeat: { name: 'logic.repeat', slots: ['times'], mouths: ['do'] },
  forever: { name: 'logic.forever', mouths: ['do'] },
  if: { name: 'logic.if', slots: ['test'], mouths: ['do'] },
  ifthenelse: { name: 'logic.if-else', slots: ['test'], mouths: ['then', 'else'] },
  while: { name: 'logic.while', slots: ['test'], mouths: ['do'] },
  until: { name: 'logic.until', slots: ['test'], mouths: ['do'] },
  waitFor: { name: 'logic.wait-until', slots: ['test'] },
  switch: { name: 'logic.switch', slots: ['value'], mouths: ['do'] },
  case: { name: 'logic.case', slots: ['value'], mouths: ['do'] },
  defaultcase: { name: 'logic.default', mouths: ['do'] },
  break: { name: 'logic.stop' },
  wait: { name: 'logic.wait', slots: ['seconds'] },
  print: { name: 'logic.print', slots: ['value'] },
  comment: { name: 'logic.comment', slots: ['text'] },
  // v3's hidden "clamp" only groups the blocks inside it, as a repeat of 1 does.
  clamp: { name: 'logic.repeat', mouths: ['do'], fixed: { times: 1 } },
  plus: { name: 'logic.plus', slots: TWO_NUMBERS, isValue: true },
  plus2: { name: 'logic.plus', slots: TWO_NUMBERS, isValue: true },
  minus: { name: 'logic.minus', slots: TWO_NUMBERS, isValue: true },
  minus2: { name: 'logic.minus', slots: TWO_NUMBERS, isValue: true },
  multiply: { name: 'logic.times', slots: TWO_NUMBERS, isValue: true },
  product2: { name: 'logic.times', slots: TWO_NUMBERS, isValue: true },
  divide: { name: 'logic.divide', slots: TWO_NUMBERS, isValue: true },
  division2: { name: 'logic.divide', slots: TWO_NUMBERS, isValue: true },
  mod: { name: 'logic.mod', slots: TWO_NUMBERS, isValue: true },
  power: { name: 'logic.power', slots: TWO_NUMBERS, isValue: true },
  sqrt: { name: 'logic.sqrt', slots: ['value'], isValue: true },
  abs: { name: 'logic.abs', slots: ['value'], isValue: true },
  neg: { name: 'logic.negative', slots: ['value'], isValue: true },
  int: { name: 'logic.round-down', slots: ['value'], isValue: true },
  random: { name: 'logic.random', slots: ['from', 'to'], isValue: true },
  oneOf: { name: 'logic.one-of', slots: TWO_NUMBERS, isValue: true },
  distance: { name: 'logic.distance', slots: ['x1', 'y1', 'x2', 'y2'], isValue: true },
  equal: { name: 'logic.equal', slots: TWO_NUMBERS, isValue: true },
  not_equal_to: { name: 'logic.not-equal', slots: TWO_NUMBERS, isValue: true },
  less: { name: 'logic.less', slots: TWO_NUMBERS, isValue: true },
  greater: { name: 'logic.more', slots: TWO_NUMBERS, isValue: true },
  less_than_or_equal_to: { name: 'logic.at-most', slots: TWO_NUMBERS, isValue: true },
  greater_than_or_equal_to: { name: 'logic.at-least', slots: TWO_NUMBERS, isValue: true },
  and: { name: 'logic.and', slots: TWO_NUMBERS, isValue: true },
  or: { name: 'logic.or', slots: TWO_NUMBERS, isValue: true },
  not: { name: 'logic.not', slots: ['value'], isValue: true },
  toascii: { name: 'logic.to-letter', slots: ['value'], isValue: true },
  float2string: { name: 'logic.as-fraction', slots: ['value'], isValue: true },
};

// Graphics, pen and stage (11 §5.2, §5.3). v3's set colour changes only the hue, like our set hue.
const ART_RULES: Record<string, BlockRule> = {
  forward: { name: 'turtle.forward', slots: ['steps'] },
  back: { name: 'turtle.back', slots: ['steps'] },
  left: { name: 'turtle.left', slots: ['degrees'] },
  right: { name: 'turtle.right', slots: ['degrees'] },
  setheading: { name: 'turtle.set-heading', slots: ['degrees'] },
  setxy: { name: 'turtle.set-xy', slots: ['x', 'y'] },
  setxy2: { name: 'turtle.set-xy', slots: ['x', 'y'] },
  arc: { name: 'turtle.arc', slots: ['angle', 'radius'] },
  bezier: { name: 'turtle.bezier', slots: ['x', 'y'] },
  controlpoint1: { name: 'turtle.control-point-1', slots: ['x', 'y'] },
  controlpoint2: { name: 'turtle.control-point-2', slots: ['x', 'y'] },
  clear: { name: 'turtle.clear' },
  clean: { name: 'turtle.clear' },
  penup: { name: 'turtle.pen-up' },
  pendown: { name: 'turtle.pen-down' },
  setpensize: { name: 'turtle.set-pen-size', slots: ['size'] },
  setcolor: { name: 'turtle.set-hue', slots: ['hue'] },
  sethue: { name: 'turtle.set-hue', slots: ['hue'] },
  setshade: { name: 'turtle.set-shade', slots: ['shade'] },
  setgrey: { name: 'turtle.set-grey', slots: ['grey'] },
  settranslucency: { name: 'turtle.set-translucency', slots: ['translucency'] },
  fill: { name: 'turtle.fill', mouths: ['do'] },
  hollowline: { name: 'turtle.hollow-line', mouths: ['do'] },
  wrap: { name: 'turtle.wrap', slots: ['mode'], mouths: ['do'] },
  x: { name: 'turtle.x', isValue: true },
  y: { name: 'turtle.y', isValue: true },
  xcor: { name: 'turtle.x', isValue: true },
  ycor: { name: 'turtle.y', isValue: true },
  heading: { name: 'turtle.heading', isValue: true },
  color: { name: 'turtle.color', isValue: true },
  shade: { name: 'turtle.shade', isValue: true },
  grey: { name: 'turtle.grey', isValue: true },
  pensize: { name: 'turtle.pen-size', isValue: true },
  getred: { name: 'turtle.pen-red', isValue: true },
  getgreen: { name: 'turtle.pen-green', isValue: true },
  getblue: { name: 'turtle.pen-blue', isValue: true },
  // v3's white and black set the shade, as their macros do (PenBlocks.js).
  white: { name: 'turtle.set-shade', fixed: { shade: 100 } },
  black: { name: 'turtle.set-shade', fixed: { shade: 0 } },
  scrollxy: { name: 'stage.scroll', slots: ['x', 'y'] },
  width: { name: 'stage.width', isValue: true },
  height: { name: 'stage.height', isValue: true },
  toppos: { name: 'stage.top', isValue: true },
  bottompos: { name: 'stage.bottom', isValue: true },
  leftpos: { name: 'stage.left', isValue: true },
  rightpos: { name: 'stage.right', isValue: true },
};

// Rhythm, meter and pitch (11 §5.5).
const RHYTHM_AND_PITCH_RULES: Record<string, BlockRule> = {
  newnote: { name: 'music.note', slots: ['value'], mouths: ['do'] },
  rest2: { name: 'music.rest' },
  // v3's note shortcuts are a rhythm of one note (RhythmBlockPaletteBlocks.js).
  wholeNote: { name: 'music.rhythm', fixed: { count: 1, value: 1 } },
  halfNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/2' } },
  quarterNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/4' } },
  eighthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/8' } },
  sixteenthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/16' } },
  thirtysecondNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/32' } },
  sixtyfourthNote: { name: 'music.rhythm', fixed: { count: 1, value: '1/64' } },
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
  // v3 labels everybeatdo "on every note do": its action runs at each note (v3 MeterActions.onEveryNoteDo).
  everybeatdo: { name: 'music.on-every-note', slots: ['action'] },
  everybeatdonew: { name: 'music.on-every-beat', slots: ['action'] },
  onbeatdo: { name: 'music.on-strong-beat', slots: ['beat', 'action'] },
  offbeatdo: { name: 'music.on-weak-beat', slots: ['action'] },
  drift: { name: 'music.free-time', mouths: ['do'] },
  hertz: { name: 'music.hertz', slots: ['hz'] },
  steppitch: { name: 'music.step-pitch', slots: ['steps'] },
  pitchnumber: { name: 'music.pitch-number', slots: ['number'] },
  // Despite its name, v3's scaledegree is its "nth modal pitch", counted from 0 (v3 PitchBlocks.js).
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
  outputtools: {
    name: 'music.pitch-as',
    slots: ['pitch'],
    ownValue: 'as',
    readOwnValue: toPitchFormat,
    isValue: true,
  },
};

// Intervals, tone, ornament, volume and drums (11 §5.5, §5.6).
const SOUND_RULES: Record<string, BlockRule> = {
  setkey2: { name: 'music.set-key', slots: ['key', 'mode'] },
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
  setpanning: { name: 'music.set-pan', slots: ['pan'] },
  notevolumefactor: { name: 'music.volume', isValue: true },
  playdrum: { name: 'drums.play-drum', slots: ['drum'] },
  setdrum: { name: 'drums.set-drum', slots: ['drum'], mouths: ['do'] },
  playeffect: { name: 'drums.play-effect', slots: ['effect'] },
  playnoise: { name: 'drums.play-noise', slots: ['noise'] },
};

/** Each v3 block that becomes one of ours by a plain rule, by v3 name. */
export const BLOCK_RULES: Readonly<Record<string, BlockRule>> = {
  ...LOGIC_RULES,
  ...ART_RULES,
  ...RHYTHM_AND_PITCH_RULES,
  ...SOUND_RULES,
  ...EXTRA_RULES,
  ...SENSORS_MEDIA_RULES,
  ...SOUND_FILE_RULES,
};
