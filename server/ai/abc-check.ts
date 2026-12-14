// A meter the app's ABC reader reads: C, C| (cut time), or beats over a note value, like 3/4 or 2+3/8.
const METER = /^(C\|?|\d+(\+\d+)*\/\d+)$/;
// Field lines, like `T:Happy` or `w:` lyrics, and comment lines are not music.
const FIELD_LINE = /^[A-Za-z]:|^%/;
// Parts of a music line the reader reads past: "annotations", !decorations!, {grace notes} and [K:inline] fields.
const READ_PAST = /"[^"]*"|![^!]*!|\{[^}]*\}|\[[A-Za-z]:[^\]]*\]/g;
// Everything else in a music line: notes and rests, lengths, octave marks, accidentals, bar lines,
// repeats, ties, chords, tuplets and broken rhythm.
const MUSIC_CHARACTERS = /^[A-Ga-gzxZX0-9/,'^_=|:[\]()<>\-.~&\s]*$/;
// A flat written as a letter b, like `Bb`: ABC writes it `_B`.
const LETTER_FLAT = /[A-G]b(?=[\s|,\d/]|$)/;
const NOTE = /[A-Ga-g]/;

function fieldValue(tune: string, name: string): string | undefined {
  const line = tune.split('\n').find((text) => text.startsWith(`${name}:`));
  return line?.slice(name.length + 1).trim();
}

function musicLines(tune: string): string[] {
  const lines = tune.split('\n');
  const keyLine = lines.findIndex((line) => line.startsWith('K:'));
  return lines.slice(keyLine + 1).filter((line) => !FIELD_LINE.test(line));
}

// What is wrong with one line of music, or undefined when it is fine.
function lineProblem(line: string): string | undefined {
  const music = line.replace(READ_PAST, ' ');
  if (music.includes('#'))
    return 'a sharp is written with ^ before the note, like ^F, never with #';
  if (LETTER_FLAT.test(music))
    return 'a flat is written with _ before the note, like _B, never with b';
  if (!MUSIC_CHARACTERS.test(music)) return `the line "${line}" has letters that are not notes`;
  return undefined;
}

/** What is wrong with a tune, in words for the model to fix it, or undefined when the app's ABC
 * reader can read it: a meter it knows, a K: key line, notes, and only marks it reads. */
export function tuneProblem(tune: string): string | undefined {
  const meter = fieldValue(tune, 'M');
  if (meter !== undefined && !METER.test(meter)) {
    return `the meter "M:${meter}" must be beats over a note value, like M:4/4, or M:C`;
  }
  if (fieldValue(tune, 'K') === undefined) return 'the tune has no K: key line';
  const lines = musicLines(tune);
  if (!lines.some((line) => NOTE.test(line.replace(READ_PAST, ' ')))) {
    return 'the tune has no notes after its K: line';
  }
  for (const line of lines) {
    const problem = lineProblem(line);
    if (problem !== undefined) return problem;
  }
  return undefined;
}
