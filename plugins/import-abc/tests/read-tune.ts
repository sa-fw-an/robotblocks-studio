import { addFractions, fractionToText, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { BarRepeat, ImportedNote, NamedSong, SongsRead } from '../../import-song/services';
import type { ReaderTools } from '../abc-voice';
import { readAbcSongs } from '../read-abc';

// In the stand-ins, a slashed grace note plays a 32nd note; others share half the main note.
const CRUSHED = makeFraction(1, 32);
const LETTER_STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The bars each voice's repeats were handed over as, for the tests of repeat signs. */
export const handedBars: BarRepeat[][] = [];

// In the stand-ins, p and f are the only dynamics marks.
const MARK_VOLUMES = new Map([
  ['p', 30],
  ['f', 65],
]);

// A plugin's tests may not use another plugin's code, so these stand in for import-song's:
// a pitch is named by its letter, signs and octave, a drum by its staff place, and bars play once each.
const TOOLS: ReaderTools = {
  writtenPitch: (letter, alter, octave) => {
    const signCount = Math.trunc(alter);
    const signs = signCount > 0 ? '#'.repeat(signCount) : 'b'.repeat(-signCount);
    const key = 12 + octave * 12 + (LETTER_STEPS[letter] ?? 0) + alter;
    return { key, pitch: { name: letter + signs, octave } };
  },
  drumOnStaff: (step, octave) => `drum on ${step}${String(octave)}`,
  drumOf: (key) => `drum key ${String(key)}`,
  instrumentOf: (program) => `program ${String(program)}`,
  playOrder: (bars) => {
    handedBars.push([...bars]);
    return bars.map((_bar, index) => index);
  },
  timeBars: (parts, startChanges) => {
    const changes = [...startChanges];
    const notes = parts.map(({ bars }) => {
      let start = makeFraction(0, 1);
      return bars.flatMap((bar) => {
        const barStart = start;
        start = addFractions(start, bar.length);
        for (const change of bar.changes)
          changes.push({ ...change, at: addFractions(barStart, change.at) });
        return bar.notes.map((note) => ({ ...note, start: addFractions(barStart, note.start) }));
      });
    });
    return { notes, changes };
  },
  graceLengths: (main, { isSlashed, written }) =>
    written.map(() =>
      isSlashed ? CRUSHED : multiplyFractions(main, makeFraction(1, 2 * written.length)),
    ),
  volumeOf: (mark) => MARK_VOLUMES.get(mark),
};

/** What the reader makes of an ABC file's text. */
export function readText(text: string): SongsRead {
  return readAbcSongs(new TextEncoder().encode(text), TOOLS);
}

/** The songs of an ABC file's text. */
export function readSongs(text: string): NamedSong[] {
  const read = readText(text);
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  return read.songs;
}

// The marks after a note's length, like ` tied staccato volume 30`.
function marksOf(note: ImportedNote): string {
  return [
    note.isTiedToNext === true ? ' tied' : '',
    note.isStaccato === true ? ' staccato' : '',
    note.isAccented === true ? ' accent' : '',
    note.hairpin === undefined ? '' : ` ${note.hairpin}`,
    note.volume === undefined ? '' : ` volume ${String(note.volume)}`,
  ].join('');
}

function describe(note: ImportedNote): string {
  const sound = note.drum ?? `${note.pitch?.name ?? ''}${String(note.pitch?.octave ?? '')}`;
  return `${sound} ${fractionToText(note.start)} ${fractionToText(note.length)}${marksOf(note)}`;
}

/** Each note of a part of the first tune of an ABC file's text, as "pitch start length", in whole notes,
 * then its tie, staccato, accent, hairpin and volume. */
export function notesOf(text: string, part = 0): string[] {
  return (readSongs(text)[0]?.song.parts[part]?.notes ?? []).map(describe);
}
