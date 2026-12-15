/** The blocks written as plain JavaScript instead of a call on `mouse`, like `for (…)` for repeat. */
export type JavaScriptForm = 'repeat' | 'if' | 'if-else' | 'while';

/** The blocks written as plain JavaScript, by full name. */
export const JAVASCRIPT_FORMS: Readonly<Record<string, JavaScriptForm>> = {
  'logic.repeat': 'repeat',
  'logic.if': 'if',
  'logic.if-else': 'if-else',
  'logic.while': 'while',
};

// Methods that don't follow the rule. The first four were released before the rule; the rest are
// blocks whose short name another block has too. Method names are released: they never change.
const METHOD_NAMES: Readonly<Record<string, string>> = {
  'logic.do': 'doAction',
  'music.note': 'playNote',
  'music.pitch': 'playPitch',
  'turtle.set-xy': 'setXY',
  'arpeggio.arpeggio': 'arpeggioTool',
  'data.get': 'getDictionaryKey',
  'data.set': 'setDictionaryKey',
  'sensors.key': 'keyPressed',
  'stage.left': 'stageLeft',
  'stage.right': 'stageRight',
  'tempo-tool.tempo': 'tempoTool',
};

/** The method a block is written with, like `mouse.penUp()`: its short name in camelCase, unless the table above names it. */
export function methodName(fullName: string): string {
  const named = METHOD_NAMES[fullName];
  if (named !== undefined) return named;
  const shortName = fullName.slice(fullName.indexOf('.') + 1);
  return shortName.replace(/-(\w)/g, (_dash, letter: string) => letter.toUpperCase());
}
