import { addFractions, fractionToText, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { BarRepeat, ImportedNote, NamedSong, SongsRead } from '../../import-song/services';
import type { ReaderTools } from '../part-reading';
import { readMusicXmlSongs } from '../read-musicxml';

// In the stand-ins, a slashed grace note plays a 32nd note; others as written, else half the main note.
const CRUSHED = makeFraction(1, 32);
const LETTER_STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The bars each file's repeats were handed over as, for the tests of repeat signs. */
export const handedBars: BarRepeat[][] = [];

// In the stand-ins, p and f are the only dynamics marks.
const MARK_VOLUMES = new Map([
  ['p', 30],
  ['f', 65],
]);

// A plugin's tests may not use another plugin's code, so these stand in for import-song's:
// a pitch is named by its letter, signs and octave; drums and programs by their numbers; bars play once each.
const TOOLS: ReaderTools = {
  writtenPitch: (letter, alter, octave) => {
    const signs = alter > 0 ? '#'.repeat(alter) : 'b'.repeat(-alter);
    const key = 12 + octave * 12 + (LETTER_STEPS[letter] ?? 0) + alter;
    return { key, pitch: { name: letter + signs, octave } };
  },
  drumOnStaff: (step, octave, head) => `${head} head on ${step}${String(octave)}`,
  drumOf: (key) => `drum key ${String(key)}`,
  drumOfKeyAt: (key) => `drum key ${String(key)}`,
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
    written.map((length) => {
      if (isSlashed) return CRUSHED;
      return length ?? multiplyFractions(main, makeFraction(1, 2 * written.length));
    }),
  volumeOf: (mark) => MARK_VOLUMES.get(mark),
};

/** What the reader makes of a file's bytes. */
export function readBytes(bytes: Uint8Array): SongsRead {
  return readMusicXmlSongs(bytes, TOOLS);
}

/** The one song of a MusicXML file's text. */
export function readSong(text: string): NamedSong {
  const read = readBytes(new TextEncoder().encode(text));
  if ('problem' in read) throw new Error(`The file was not read: ${read.problem}`);
  const [song] = read.songs;
  if (song === undefined) throw new Error('The file has no song');
  return song;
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

/** Each note of a part, as "pitch start length", in whole notes, then its tie, staccato, accent, hairpin and volume. */
export function notesOf(text: string, part = 0): string[] {
  return (readSong(text).song.parts[part]?.notes ?? []).map(describe);
}

/** A partwise score with one part, named Piano, of these measures' music. */
export function onePart(measures: string[], partList = ''): string {
  const bars = measures.map(
    (music, index) => `<measure number="${String(index + 1)}">${music}</measure>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Piano</part-name>${partList}</score-part></part-list>
  <part id="P1">${bars.join('')}</part>
</score-partwise>`;
}

/** A `<note>` of a pitch like `F#4` (or `R` for a rest), lasting this many divisions, with more elements after. */
export function note(pitch: string, duration: number, more = ''): string {
  const sound =
    pitch === 'R'
      ? '<rest/>'
      : `<pitch><step>${pitch[0] ?? 'C'}</step>${alterOf(pitch)}<octave>${pitch.at(-1) ?? '4'}</octave></pitch>`;
  return `<note>${sound}<duration>${String(duration)}</duration>${more}</note>`;
}

function alterOf(pitch: string): string {
  if (pitch.includes('#')) return '<alter>1</alter>';
  if (pitch.includes('b')) return '<alter>-1</alter>';
  return '';
}
