import { addBlock, docksOf, ourId, placeholder } from './conversion.ts';
import type { Conversion, Made, SpecialRule } from './conversion.ts';
import type { V3Block } from './read-v3-file.ts';
import { literalAt } from './sensors-media-blocks.ts';
import { toPitchName } from './v3-literals.ts';

// Our sample pitch slot's note names, as plugins/sampler/center-pitch.ts lists them.
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// v3's solfège names as letters; a letter name stays itself.
const SOLFEGE_LETTERS: Record<string, string> = {
  do: 'C',
  re: 'D',
  mi: 'E',
  fa: 'F',
  sol: 'G',
  la: 'A',
  ti: 'B',
  si: 'B',
};
const ACCIDENTAL_SHIFTS: Record<string, number> = { '#': 1, b: -1 };
const KEYS_PER_OCTAVE = 12;
const HIGHEST_OCTAVE = 9;

// v3's pitch name, like `sol` or `re♭`, as our sample's note name, like `G` or `C#`.
// The name part is as short as it can be, so `bb` reads as B flat.
function toNoteName(text: string): string | undefined {
  const match = /^([a-z]+?)(#|b)?$/.exec(toPitchName(text).toLowerCase());
  if (match === null) return undefined;
  const name = match[1] ?? '';
  const natural = NOTE_NAMES.indexOf(SOLFEGE_LETTERS[name] ?? name.toUpperCase());
  if (natural === -1) return undefined;
  const shift = ACCIDENTAL_SHIFTS[match[2] ?? ''] ?? 0;
  return NOTE_NAMES[(natural + shift + KEYS_PER_OCTAVE) % KEYS_PER_OCTAVE];
}

function readOctave(conversion: Conversion, dock: number | null): number | undefined {
  const octave = Number(literalAt(conversion, dock));
  return Number.isInteger(octave) && octave >= 0 && octave <= HIGHEST_OCTAVE ? octave : undefined;
}

// The file is left out like a picture (10 §4): v3's audiofile block holds the sound as a data: text.
function customSample(conversion: Conversion, block: V3Block): Made {
  const [, pitchDock = null, octaveDock = null] = docksOf(block);
  const pitch = toNoteName(literalAt(conversion, pitchDock) ?? '');
  const octave = readOctave(conversion, octaveDock);
  if (pitch === undefined || octave === undefined) return placeholder(conversion, block, false);
  addBlock(conversion, ourId(block), { name: 'sampler.custom-sample', slots: { pitch, octave } });
  return { id: ourId(block), nextDock: null };
}

/** v3's customsample, with its audiofile inside, becomes our sound file sample. */
export const SOUND_FILE_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  customsample: customSample,
};
