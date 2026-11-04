/** One tune of an ABC file: its header lines (the file's header first, then the tune's own, from
 * `X:` to `K:`) and its body, the music. Comments are taken out. */
export type AbcTune = { headerLines: string[]; bodyLines: string[] };

import { isMidiLine } from './abc-midi';

const FIELD_LINE = /^[A-Za-z+]:/;

// `%` starts a comment to the end of the line, and a line of `%%` is a directive for other
// programs, kept only when it says how MIDI plays a voice.
function withoutComment(line: string): string {
  if (line.startsWith('%%')) return isMidiLine(line) ? line : '';
  const comment = line.indexOf('%');
  return comment === -1 ? line : line.slice(0, comment);
}

/** Whether a line is a field, like `T:Title`, rather than music. */
export function isFieldLine(line: string): boolean {
  return FIELD_LINE.test(line);
}

// The header ends at the K: line; a tune that leaves out its K: starts its music at the first line that isn't a field.
function splitTune(lines: readonly string[], fileHeader: readonly string[]): AbcTune {
  const keyLine = lines.findIndex((line) => line.startsWith('K:'));
  const firstMusic = lines.findIndex((line) => line.trim() !== '' && !isFieldLine(line));
  const bodyStart = keyLine === -1 ? (firstMusic === -1 ? lines.length : firstMusic) : keyLine + 1;
  return {
    headerLines: [...fileHeader, ...lines.slice(0, bodyStart)],
    bodyLines: lines.slice(bodyStart),
  };
}

/** The tunes of an ABC file. Each starts at an `X:` line and ends at an empty line; the lines
 * before the first tune are the file's header, which every tune shares. */
export function splitTunes(text: string): AbcTune[] {
  const lines = text.split(/\r\n|\r|\n/);
  const fileHeader: string[] = [];
  const tunes: string[][] = [];
  let tune: string[] | undefined;
  for (const rawLine of lines) {
    if (rawLine.startsWith('X:')) {
      tune = [];
      tunes.push(tune);
    }
    // A line that held only a comment is not an empty line, so it doesn't end the tune.
    const line = withoutComment(rawLine);
    if (rawLine.trim() === '') tune = undefined;
    else if (tune !== undefined) tune.push(line);
    else if (tunes.length === 0) fileHeader.push(line);
  }
  const sharedLines = fileHeader.filter((line) => isFieldLine(line) || isMidiLine(line));
  return tunes.map((each) => splitTune(each, sharedLines));
}
