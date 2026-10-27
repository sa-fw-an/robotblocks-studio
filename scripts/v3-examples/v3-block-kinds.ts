/** v3 blocks whose arguments our block reads only as numbers. Plus joins words too, as v3's does, so it isn't here. */
export const NUMBERS_ONLY_BLOCKS: ReadonlySet<string> = new Set([
  'minus',
  'minus2',
  'multiply',
  'product2',
  'divide',
  'division2',
  'mod',
  'power',
  'sqrt',
  'abs',
  'neg',
  'int',
  'random',
  'less',
  'greater',
  'less_than_or_equal_to',
  'greater_than_or_equal_to',
  'distance',
  'namedarg',
  'arg',
]);

/** Slots that keep a fraction exact, like a note value, so v3's `1 ÷ 4` becomes `1/4`, by `block slot`. */
export const FRACTION_SLOTS: ReadonlySet<string> = new Set([
  'music.note value',
  'music.set-tempo beat-value',
  'music.master-tempo beat-value',
  'music.tempo-for beat-value',
  'music.set-meter value',
  'music.notes-played value',
  'music.vibrato rate',
  'music.staccato length',
  'music.slur length',
  'music.multiply-note-value factor',
  'music.swing amount',
  'music.swing value',
  'music.tuplet value',
  'music.rhythm value',
  'music.neighbour value',
  'music.semitone-neighbour value',
  'music.pickup length',
  'logic.change-by by',
  'logic.plus left',
  'logic.plus right',
  'logic.minus left',
  'logic.minus right',
  'logic.times left',
  'logic.times right',
  'logic.divide left',
  'logic.divide right',
]);

/** v3 blocks that only shape v3's own layout or running. They are left out and the blocks below move up (11 §7.1). */
export const SEE_THROUGH_BLOCKS: ReadonlySet<string> = new Set([
  'vspace',
  'hspace',
  'hidden',
  'hiddennoflow',
  'showblocks',
  'hideblocks',
]);

/** v3 value blocks that need more than a plain rule (see special-blocks.ts). */
export const SPECIAL_VALUES: ReadonlySet<string> = new Set([
  'calcArg',
  'namedcalcArg',
  'mypitch',
  'makeblock',
]);

/** v3 value blocks we don't have yet. Knowing they are values tells a placeholder which docks are slots. */
export const UNSUPPORTED_VALUES: ReadonlySet<string> = new Set([
  'media',
  'myclick',
  'mycursorover',
  'mycursorout',
  'mycursordown',
  'mycursorup',
  'getDict2',
  'mousex',
  'mousey',
  'mousebutton',
  'keyboard',
  'loudness',
  'getcolorpixel',
  'getred',
  'inputvalue',
  'loadFile',
  'audiofile',
  'grid',
  'scaledegree2',
  'customsample',
  'time',
]);
