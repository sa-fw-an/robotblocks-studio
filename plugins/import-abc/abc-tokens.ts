import type { Fraction } from '@rbs/plugin-api';
import type { JumpMark } from '../import-song/services';

/** A note as ABC writes it: its capital letter, its octave (C4 is middle C), its written accidental
 * (sharps above 0, flats below, 0 a natural, 0.5 a quarter tone up) if it has one, its length in unit notes, and its tie. */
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
  // `.` before a note or chord: it is staccato.
  | { kind: 'staccato' }
  // Any other decoration, by its name, like `p` for `!p!`.
  | { kind: 'decoration'; name: string }
  // `{g}` grace notes before the next note, or `{/g}`, slashed: an acciaccatura.
  | { kind: 'grace'; isSlashed: boolean; notes: AbcNote[] }
  // A `%%MIDI` line, like `%%MIDI program 40`.
  | { kind: 'midi'; line: string };
