const DIGIT_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
];

/** Text as a LilyPond string: inside one only \ and " are special. */
export function lilypondString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** A number in letters only, as LilyPond's names need: 12 is `OneTwo`. */
export function wordForNumber(number: number): string {
  return String(number).replace(/\d/g, (digit) => DIGIT_WORDS[Number(digit)] ?? '');
}

/** The name of a part's music in the file, like `partOne`. */
export function partIdentifier(index: number): string {
  return `part${wordForNumber(index + 1)}`;
}
