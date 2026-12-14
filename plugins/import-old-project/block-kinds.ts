/** Old blocks whose arguments our block reads only as numbers. Plus joins words too, so it isn't here. */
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
  'clampNumber',
  'namedarg',
  'arg',
]);

/** Slots that keep a fraction exact, like a note value, so an old `1 ÷ 4` becomes `1/4`, by `block slot`. */
export const FRACTION_SLOTS: ReadonlySet<string> = new Set([
  'music.note value',
  'music.rhythm value',
  'music.set-tempo beat-value',
  'music.master-tempo beat-value',
  'music.set-meter value',
  'music.notes-played value',
  'music.vibrato rate',
  'music.staccato length',
  'music.slur length',
  'music.multiply-note-value factor',
  'music.swing amount',
  'music.swing value',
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

/** Old blocks that only shape the old app's layout. They are left out and the blocks below move up. */
export const SEE_THROUGH_BLOCKS: ReadonlySet<string> = new Set([
  'vspace',
  'hspace',
  'hidden',
  'hiddennoflow',
  'showblocks',
  'hideblocks',
]);

/** Old value blocks that need more than a plain rule (see special-blocks.ts). */
export const SPECIAL_VALUES: ReadonlySet<string> = new Set([
  'media',
  'calcArg',
  'namedcalcArg',
  'mypitch',
  'makeblock',
  'getDict2',
  'customsample',
]);

/** Old value blocks we have no block for. Knowing they are values tells a placeholder which docks are slots. */
export const UNSUPPORTED_VALUES: ReadonlySet<string> = new Set([
  'myclick',
  'mycursorover',
  'mycursorout',
  'mycursordown',
  'mycursorup',
  'loadFile',
  'audiofile',
  'grid',
  'scaledegree2',
]);
