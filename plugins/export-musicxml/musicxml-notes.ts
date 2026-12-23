import type { Fraction } from '@rbs/plugin-api';
import type {
  HairpinKind,
  NoteMarks,
  ScoreDrum,
  ScoreLyric,
  ScorePitch,
  ScoreTuplet,
  WrittenNote,
} from '../score/services';
import { noteheadElement, unpitchedElement } from './musicxml-drums';
import type { DrumIds } from './musicxml-drums';
import { xmlText } from './xml-text';

// MusicXML's name for each note head value, by the value's bottom: 4 is a quarter note.
const TYPE_NAMES: Record<number, string> = {
  1: 'whole',
  2: 'half',
  4: 'quarter',
  8: 'eighth',
  16: '16th',
  32: '32nd',
  64: '64th',
  128: '128th',
  256: '256th',
  512: '512th',
  1024: '1024th',
};
const QUARTERS_PER_WHOLE = 4;

/** A note's length in divisions, MusicXML's unit: `divisions` of them make a quarter note. */
function durationIn(length: Fraction, divisions: number): number {
  return (length.top * QUARTERS_PER_WHOLE * divisions) / length.bottom;
}

function pitchElement(pitch: ScorePitch): string {
  const alter = pitch.alter === 0 ? '' : `<alter>${String(pitch.alter)}</alter>`;
  return `<pitch><step>${pitch.step}</step>${alter}<octave>${String(pitch.octave)}</octave></pitch>`;
}

function timeModification(tuplet: ScoreTuplet | undefined): string {
  if (tuplet === undefined) return '';
  return `<time-modification><actual-notes>${String(tuplet.actual)}</actual-notes><normal-notes>${String(tuplet.normal)}</normal-notes></time-modification>`;
}

// A tuplet's ends, a slur and the articulations go on a chord's first note only, so a chord gets one of each.
function tupletNotations(tuplet: ScoreTuplet | undefined): string[] {
  const place = tuplet?.place;
  const start = place === 'first' || place === 'only' ? ['<tuplet type="start"/>'] : [];
  return place === 'last' || place === 'only' ? [...start, '<tuplet type="stop"/>'] : start;
}

function markNotations(marks: NoteMarks | undefined): string[] {
  if (marks === undefined) return [];
  const slurType = marks.slur === 'end' ? 'stop' : 'start';
  const slur = marks.slur === undefined ? [] : [`<slur type="${slurType}" number="1"/>`];
  const articulations = [
    marks.isAccented === true ? '<accent/>' : '',
    marks.isStaccato === true ? '<staccato/>' : '',
  ].join('');
  return articulations === '' ? slur : [...slur, `<articulations>${articulations}</articulations>`];
}

function notationsElement(note: WrittenNote, ties: readonly string[], isFirstSound: boolean) {
  const notations = ties.map((type) => `<tied type="${type}"/>`);
  if (isFirstSound) notations.push(...tupletNotations(note.tuplet), ...markNotations(note.marks));
  return notations.length === 0 ? '' : `<notations>${notations.join('')}</notations>`;
}

function lyricElement({ verse, text, syllable }: ScoreLyric): string {
  return `<lyric number="${String(verse)}"><syllabic>${syllable}</syllabic><text>${xmlText(text)}</text></lyric>`;
}

/** How one `<note>` element of a note head is written: the note head, the sounds the head before ties into it,
 * the part's divisions and drum ids, and the drum it sounds, if any. */
type NoteWriting = {
  note: WrittenNote;
  tiedBefore: readonly string[];
  divisions: number;
  drumIds: DrumIds;
  drum?: ScoreDrum;
};

/** One sound of a note head: its `<pitch>` or `<unpitched>` element, whether it is tied to the next head, and its drum, if any. */
type HeadSound = { sound: string; isTiedOn: boolean; drum: ScoreDrum | undefined };

// A whole head ties every sound; a chord's pitch tied on its own ties only that pitch.
function soundsOf(note: WrittenNote): HeadSound[] {
  const pitches = note.pitches.map((pitch, place) => ({
    sound: pitchElement(pitch),
    isTiedOn: note.isTiedToNext || note.tiedPitches?.includes(place) === true,
    drum: undefined,
  }));
  const drums = note.drums.map((drum) => ({
    sound: unpitchedElement(drum),
    isTiedOn: note.isTiedToNext,
    drum,
  }));
  return [...pitches, ...drums];
}

/** The sounds of a note head that are tied into the next head, by their element, so the next head can stop each tie. */
export function tiedSounds(note: WrittenNote): string[] {
  return soundsOf(note)
    .filter((headSound) => headSound.isTiedOn)
    .map((headSound) => headSound.sound);
}

// The order MusicXML asks for: duration, tie, instrument, voice, type, dots, time-modification,
// notehead, notations, then lyrics. A tie stops on the same sound it started on.
function afterSound(writing: NoteWriting, headSound: HeadSound, isFirstSound: boolean): string {
  const { note, drum } = writing;
  const wasTied = writing.tiedBefore.includes(headSound.sound);
  const ties = (wasTied ? ['stop'] : []).concat(headSound.isTiedOn ? ['start'] : []);
  const instrumentId = drum === undefined ? undefined : writing.drumIds.get(drum.instrument);
  return [
    `<duration>${String(durationIn(note.length, writing.divisions))}</duration>`,
    ...ties.map((type) => `<tie type="${type}"/>`),
    instrumentId === undefined ? '' : `<instrument id="${instrumentId}"/>`,
    '<voice>1</voice>',
    `<type>${TYPE_NAMES[note.value.bottom] ?? 'quarter'}</type>`,
    '<dot/>'.repeat(note.dots),
    timeModification(note.tuplet),
    drum === undefined ? '' : noteheadElement(drum),
    notationsElement(note, ties, isFirstSound),
    ...(isFirstSound ? (note.lyrics ?? []).map(lyricElement) : []),
  ].join('');
}

/** The `<note>` elements of one note head: one for each pitch or drum, the later ones marked as a chord. */
export function noteElements(writing: Omit<NoteWriting, 'drum'>): string[] {
  const { note } = writing;
  const sounds = soundsOf(note);
  if (sounds.length === 0) {
    const rest = note.isWholeBarRest === true ? '<rest measure="yes"/>' : '<rest/>';
    const silence = { sound: rest, isTiedOn: false, drum: undefined };
    return [`<note>${rest}${afterSound(writing, silence, true)}</note>`];
  }
  return sounds.map((headSound, index) => {
    const { sound, drum } = headSound;
    const soundWriting = drum === undefined ? writing : { ...writing, drum };
    const details = afterSound(soundWriting, headSound, index === 0);
    return `<note>${index === 0 ? '' : '<chord/>'}${sound}${details}</note>`;
  });
}

// MusicXML calls a decrescendo wedge a diminuendo.
const WEDGE_TYPES: Record<HairpinKind, string> = {
  crescendo: 'crescendo',
  decrescendo: 'diminuendo',
};

function direction(content: string): string {
  return `<direction placement="below"><direction-type>${content}</direction-type></direction>`;
}

/** The directions before a note: its dynamic and the start of a hairpin (a wedge). */
export function directionsBefore(marks: NoteMarks | undefined): string[] {
  const dynamic = marks?.dynamic;
  const hairpin = marks?.hairpinStart;
  return [
    ...(dynamic === undefined ? [] : [direction(`<dynamics><${dynamic}/></dynamics>`)]),
    ...(hairpin === undefined ? [] : [direction(`<wedge type="${WEDGE_TYPES[hairpin]}"/>`)]),
  ];
}

/** The direction after a note that ends a hairpin. */
export function directionsAfter(marks: NoteMarks | undefined): string[] {
  return marks?.hairpinEnd === undefined ? [] : [direction('<wedge type="stop"/>')];
}
