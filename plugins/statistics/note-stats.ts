import { isList, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainValue, SentMessage } from '@rbs/plugin-api';
import type { ReceivedNotePlayed } from '../music/services';
import { countDuplets } from './duplets';
import type { Meter } from './duplets';

/** A pitch that sounded: its name as music wrote it, like `sol 4`, and how high it sounded in hertz. */
type HeardPitch = { text: string; hz: number };

/** What the notes of one run add up to. A chord is one note; each drum in a note is one hit. */
export type NoteStats = {
  noteCount: number;
  lowest: HeardPitch | undefined;
  highest: HeardPitch | undefined;
  // Each name once, like `sol` or `B♭`, in the order first played.
  noteNames: string[];
  // Notes with nothing that sounds, like one holding a `rest`.
  restCount: number;
  dupletCount: number;
  tripletCount: number;
  quintupletCount: number;
  drumHits: number;
};

// A pitch's name is the words before its octave: `sol` in `sol 4 +12¢`. A pitch in hertz has none.
const NAME_BEFORE_OCTAVE = /^(\D+?) -?\d/;
// A note value whose bottom has an odd part is in a tuplet: 1/12 is a triplet eighth (plugins/score/README.md).
const TRIPLET_PART = 3;
const QUINTUPLET_PART = 5;

// The note came from the music plugin, so each pitch's words and hertz are checked before use.
function heardPitches(data: ReceivedNotePlayed): HeardPitch[] {
  const texts = isList(data.pitches) ? data.pitches : [];
  const hzs = isList(data.hz) ? data.hz : [];
  const heard: HeardPitch[] = [];
  texts.forEach((text, index) => {
    const hz = hzs[index];
    if (typeof text === 'string' && typeof hz === 'number') heard.push({ text, hz });
  });
  return heard;
}

function oddPartOf(noteValue: PlainValue | undefined): number {
  const value = typeof noteValue === 'string' ? readFraction(noteValue) : undefined;
  let odd = value?.bottom ?? 1;
  while (odd % 2 === 0) odd /= 2;
  return odd;
}

function emptyNoteStats(): NoteStats {
  return {
    noteCount: 0,
    lowest: undefined,
    highest: undefined,
    noteNames: [],
    restCount: 0,
    dupletCount: 0,
    tripletCount: 0,
    quintupletCount: 0,
    drumHits: 0,
  };
}

function addPitch(stats: NoteStats, pitch: HeardPitch): void {
  if (stats.lowest === undefined || pitch.hz < stats.lowest.hz) stats.lowest = pitch;
  if (stats.highest === undefined || pitch.hz > stats.highest.hz) stats.highest = pitch;
  const name = NAME_BEFORE_OCTAVE.exec(pitch.text)?.[1];
  if (name !== undefined && !stats.noteNames.includes(name)) stats.noteNames.push(name);
}

function addNote(stats: NoteStats, data: ReceivedNotePlayed): void {
  const pitches = heardPitches(data);
  const drumHits = isList(data.drums) ? data.drums.length : 0;
  if (pitches.length === 0 && drumHits === 0) {
    stats.restCount += 1;
    return;
  }
  if (pitches.length > 0) stats.noteCount += 1;
  stats.drumHits += drumHits;
  for (const pitch of pitches) addPitch(stats, pitch);
  const oddPart = oddPartOf(data.noteValue);
  if (oddPart === TRIPLET_PART) stats.tripletCount += 1;
  if (oddPart === QUINTUPLET_PART) stats.quintupletCount += 1;
}

/** Adds up every heard `music.notePlayed` message of a run: notes, lowest and highest pitch, names, rests, tuplets and drum hits. */
export function readNoteStats(messages: readonly SentMessage[], startingMeter: Meter): NoteStats {
  // Nobody hears a note of a muted or soloed-out stack.
  const heard = messages.filter(({ data }) => !isPlainObject(data) || data.isSilent !== true);
  const stats = { ...emptyNoteStats(), dupletCount: countDuplets(heard, startingMeter) };
  for (const message of heard) {
    if (message.name === 'music.notePlayed' && isPlainObject(message.data)) {
      addNote(stats, message.data);
    }
  }
  return stats;
}
