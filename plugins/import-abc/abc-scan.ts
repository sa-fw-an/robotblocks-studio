import { makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { JumpMark } from '../import-song/services';
import { JUMP_DECORATIONS } from './abc-jumps';

/** A note as ABC writes it: its capital letter, its octave (C4 is middle C), its written accidental
 * (sharps above 0, flats below, 0 a natural) if it has one, its length in unit notes, and its tie. */
export type AbcNote = {
  letter: string;
  octave: number;
  accidental?: number;
  length: Fraction;
  isTied: boolean;
};

/** One thing in a line of ABC music, in the order written. */
export type AbcToken =
  // A note, or a chord `[CEG]`, which lasts as long as its first note.
  | { kind: 'sound'; notes: AbcNote[] }
  | { kind: 'rest'; length: Fraction }
  // `Z4` rests for 4 whole bars.
  | { kind: 'barRest'; bars: number }
  // `(p:q:r`: the next r notes play p (`actual`) in the time of q (`normal`); 0 when left out.
  | { kind: 'tuplet'; actual: number; normal: number; noteCount: number }
  // `>` dots the note before and halves the note after; `<` the other way round.
  | { kind: 'broken'; before: Fraction; after: Fraction }
  | { kind: 'bar'; endsRepeat: number; startsRepeat: boolean; endsSection: boolean }
  | { kind: 'ending'; numbers: number[] }
  | { kind: 'field'; name: string; value: string }
  // `&` starts another voice from the start of the bar.
  | { kind: 'overlay' }
  // A decoration like `!D.C.!` or `!segno!` that makes play jump.
  | { kind: 'jump'; jump: JumpMark }
  // `{g}` grace notes before the next note, or `{/g}`, slashed: an acciaccatura.
  | { kind: 'grace'; isSlashed: boolean; notes: AbcNote[] };

type Scanner = { text: string; at: number };

// A written number bigger than this is a broken file; it is read as this.
const LARGEST_NUMBER = 1000;
// An ending numbered higher than this is a broken file.
const LARGEST_ENDING = 16;
// ABC writes octave 4 in capitals (C is middle C) and octave 5 in small letters.
const CAPITALS_OCTAVE = 4;
const ACCIDENTALS: [string, number][] = [
  ['^^', 2],
  ['__', -2],
  ['^', 1],
  ['_', -1],
  ['=', 0],
];
const BAR_LINE = /(:*)(\[\||\|\]|\|+)(:*)|::+/y;
const ENDING = /\[?(\d+(?:\s*[-,]\s*\d+)*)/y;
const INLINE_FIELD = /\[([A-Za-z]):([^\]]*)\]/y;
// Inside a chord, annotations "…", decorations !…! and +…+, and grace notes {…} are read past, up to
// their closing mark. Outside one, only annotations are; the others are read.
const SKIPPED_BETWEEN: Record<string, string> = { '"': '"', '!': '!', '+': '+', '{': '}' };
const LONGEST_BROKEN = 3;

// With no closing mark on the line, only the opening mark is read past.
function skipPast(scanner: Scanner, closing: string): void {
  const end = scanner.text.indexOf(closing, scanner.at + 1);
  scanner.at = end === -1 ? scanner.at + 1 : end + 1;
}

function readNumber(scanner: Scanner): number | undefined {
  const match = /\d+/y;
  match.lastIndex = scanner.at;
  const found = match.exec(scanner.text);
  if (found === null) return undefined;
  scanner.at += found[0].length;
  return Math.min(Number(found[0]), LARGEST_NUMBER);
}

/** A length after a note: `2`, `/2`, `3/2`, `/` (a half) or `//` (a quarter), in unit notes. */
function readLength(scanner: Scanner): Fraction {
  const top = readNumber(scanner) ?? 1;
  let bottom = 1;
  while (scanner.text[scanner.at] === '/') {
    scanner.at += 1;
    const divisor = readNumber(scanner) ?? 2;
    bottom *= divisor === 0 ? 1 : divisor;
  }
  return makeFraction(top, Math.min(bottom, LARGEST_NUMBER));
}

function readTie(scanner: Scanner): boolean {
  if (scanner.text[scanner.at] !== '-') return false;
  scanner.at += 1;
  return true;
}

function readAccidental(scanner: Scanner): number | undefined {
  const found = ACCIDENTALS.find(([sign]) => scanner.text.startsWith(sign, scanner.at));
  if (found === undefined) return undefined;
  scanner.at += found[0].length;
  return found[1];
}

// Like `^f'`, F♯6: an accidental, the letter, then each ' goes up an octave and each , down.
function readNote(scanner: Scanner): AbcNote | undefined {
  const start = scanner.at;
  const accidental = readAccidental(scanner);
  const written = scanner.text[scanner.at] ?? '';
  if (!/[A-Ga-g]/.test(written)) {
    scanner.at = start;
    return undefined;
  }
  scanner.at += 1;
  let octave = written === written.toUpperCase() ? CAPITALS_OCTAVE : CAPITALS_OCTAVE + 1;
  while (scanner.text[scanner.at] === "'" || scanner.text[scanner.at] === ',') {
    octave += scanner.text[scanner.at] === "'" ? 1 : -1;
    scanner.at += 1;
  }
  const length = readLength(scanner);
  const isTied = readTie(scanner);
  const note = { letter: written.toUpperCase(), octave, length, isTied };
  return accidental === undefined ? note : { ...note, accidental };
}

// A chord lasts as long as its first note, times the length after `]`; a `-` after `]` ties every note.
function readChord(scanner: Scanner): AbcToken | undefined {
  scanner.at += 1;
  const notes: AbcNote[] = [];
  while (scanner.at < scanner.text.length && scanner.text[scanner.at] !== ']') {
    const closing = SKIPPED_BETWEEN[scanner.text[scanner.at] ?? ''];
    const note = closing === undefined ? readNote(scanner) : undefined;
    if (closing !== undefined) skipPast(scanner, closing);
    else if (note === undefined) scanner.at += 1;
    else notes.push(note);
  }
  scanner.at += 1;
  const length = readLength(scanner);
  const isTied = readTie(scanner);
  const firstLength = multiplyFractions(notes[0]?.length ?? makeFraction(1, 1), length);
  const sounding = notes.map((note) => ({
    ...note,
    length: firstLength,
    isTied: note.isTied || isTied,
  }));
  return sounding.length === 0 ? undefined : { kind: 'sound', notes: sounding };
}

// `1`, `1,3` and `1-3` name the passes an ending plays on.
function endingNumbers(text: string): number[] {
  return text.split(',').flatMap((part) => {
    const [from = 0, to = from] = part.split('-').map((each) => Number(each.trim()));
    const numbers: number[] = [];
    for (let pass = from; pass <= Math.min(to, LARGEST_ENDING); pass++) numbers.push(pass);
    return numbers;
  });
}

function readEnding(scanner: Scanner): AbcToken | undefined {
  ENDING.lastIndex = scanner.at;
  const found = ENDING.exec(scanner.text);
  if (found === null) return undefined;
  scanner.at += found[0].length;
  return { kind: 'ending', numbers: endingNumbers(found[1] ?? '') };
}

// Colons before the bar line end a repeat (`::|` plays three times); colons after it start one.
// `::` alone ends one repeat and starts the next.
function barToken(before: string, line: string, after: string): AbcToken {
  if (line === '') return { kind: 'bar', endsRepeat: 2, startsRepeat: true, endsSection: false };
  return {
    kind: 'bar',
    endsRepeat: before.length === 0 ? 0 : before.length + 1,
    startsRepeat: after.length > 0,
    endsSection: line === '||' || line === '|]' || line === '[|',
  };
}

// A bar line may be followed by the ending it starts, like `|1` or `:|2`.
function readBar(scanner: Scanner): AbcToken[] {
  BAR_LINE.lastIndex = scanner.at;
  const found = BAR_LINE.exec(scanner.text);
  if (found === null) {
    scanner.at += 1;
    return [];
  }
  scanner.at += found[0].length;
  const [text, before = '', line = '', after = ''] = found;
  const bar = barToken(before, line, after);
  const ending = text.endsWith('|') ? readEnding(scanner) : undefined;
  return ending === undefined ? [bar] : [bar, ending];
}

function readRest(scanner: Scanner): AbcToken {
  const written = scanner.text[scanner.at];
  scanner.at += 1;
  if (written === 'Z' || written === 'X')
    return { kind: 'barRest', bars: readNumber(scanner) ?? 1 };
  const length = readLength(scanner);
  readTie(scanner);
  return { kind: 'rest', length };
}

// The number after a `:` in a tuplet, or 0 when there is no `:` or it is left out.
function readTupletPart(scanner: Scanner): number {
  if (scanner.text[scanner.at] !== ':') return 0;
  scanner.at += 1;
  return readNumber(scanner) ?? 0;
}

function readTuplet(scanner: Scanner): AbcToken {
  scanner.at += 1;
  const actual = readNumber(scanner) ?? 0;
  const normal = readTupletPart(scanner);
  const noteCount = readTupletPart(scanner);
  return { kind: 'tuplet', actual, normal, noteCount };
}

// `>` makes the note before 3/2 long and the one after 1/2; `>>` 7/4 and 1/4; `>>>` 15/8 and 1/8.
function readBroken(scanner: Scanner): AbcToken {
  const sign = scanner.text[scanner.at];
  let count = 0;
  while (scanner.text[scanner.at] === sign) {
    count += 1;
    scanner.at += 1;
  }
  const short = makeFraction(1, 2 ** Math.min(count, LONGEST_BROKEN));
  const long = makeFraction(2 * short.bottom - 1, short.bottom);
  return sign === '>'
    ? { kind: 'broken', before: long, after: short }
    : { kind: 'broken', before: short, after: long };
}

function readInlineField(scanner: Scanner): AbcToken | undefined {
  INLINE_FIELD.lastIndex = scanner.at;
  const found = INLINE_FIELD.exec(scanner.text);
  if (found === null) return undefined;
  scanner.at += found[0].length;
  return { kind: 'field', name: found[1] ?? '', value: found[2] ?? '' };
}

function listOf(token: AbcToken | undefined): AbcToken[] {
  return token === undefined ? [] : [token];
}

// `[` starts an ending `[1`, a bar line `[|`, an inline field `[K:D]`, or a chord.
function readBracket(scanner: Scanner): AbcToken[] {
  const next = scanner.text[scanner.at + 1] ?? '';
  if (/\d/.test(next)) return listOf(readEnding(scanner));
  if (next === '|') return readBar(scanner);
  return listOf(readInlineField(scanner) ?? readChord(scanner));
}

// The marks between notes: bar lines, endings, fields, chords, tuplets, broken rhythm and `&`.
function readMarks(scanner: Scanner, written: string): AbcToken[] | undefined {
  if (written === '[') return readBracket(scanner);
  if (written === '|' || written === ':') return readBar(scanner);
  if (written === '(' && /\d/.test(scanner.text[scanner.at + 1] ?? '')) {
    return [readTuplet(scanner)];
  }
  if (written === '>' || written === '<') return [readBroken(scanner)];
  if (written !== '&') return undefined;
  scanner.at += 1;
  return [{ kind: 'overlay' }];
}

// A decoration `!D.C.!` (or `+D.C.+`, the older way) is a jump when it names one; others are read past.
function readDecoration(scanner: Scanner, mark: string): AbcToken[] {
  const end = scanner.text.indexOf(mark, scanner.at + 1);
  const jump =
    end === -1 ? undefined : JUMP_DECORATIONS.get(scanner.text.slice(scanner.at + 1, end));
  skipPast(scanner, mark);
  return jump === undefined ? [] : [{ kind: 'jump', jump }];
}

// The notes between `{` and `}`; the lengths written there are left out, as ABC leaves them to the player.
function readGrace(scanner: Scanner): AbcToken[] {
  const end = scanner.text.indexOf('}', scanner.at + 1);
  const inside: Scanner = {
    text: end === -1 ? '' : scanner.text.slice(scanner.at + 1, end),
    at: 0,
  };
  skipPast(scanner, '}');
  const notes: AbcNote[] = [];
  while (inside.at < inside.text.length) {
    const note = readNote(inside);
    if (note === undefined) inside.at += 1;
    else notes.push(note);
  }
  const isSlashed = inside.text.startsWith('/');
  return notes.length === 0 ? [] : [{ kind: 'grace', isSlashed, notes }];
}

function readTokens(scanner: Scanner, written: string): AbcToken[] {
  if (written === '!' || written === '+') return readDecoration(scanner, written);
  if (written === '{') return readGrace(scanner);
  const closing = SKIPPED_BETWEEN[written];
  if (closing !== undefined) {
    skipPast(scanner, closing);
    return [];
  }
  const marks = readMarks(scanner, written);
  if (marks !== undefined) return marks;
  if ('zxZX'.includes(written)) return [readRest(scanner)];
  const note = readNote(scanner);
  if (note !== undefined) return [{ kind: 'sound', notes: [note] }];
  // Anything else is read past: spaces, slurs, a decoration like . or ~, a line's ending \.
  scanner.at += 1;
  return [];
}

/** The things in one line of ABC music, in the order written. */
export function scanMusic(line: string): AbcToken[] {
  const scanner: Scanner = { text: line, at: 0 };
  const tokens: AbcToken[] = [];
  while (scanner.at < line.length) tokens.push(...readTokens(scanner, line[scanner.at] ?? ''));
  return tokens;
}
