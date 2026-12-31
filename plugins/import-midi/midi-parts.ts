import type { MidiEvent, MidiFile } from './read-midi';

/** One note of a part: its MIDI key (60 is middle C), its velocity (1 to 127), and the ticks it starts and ends on. */
type MidiNote = { key: number; velocity: number; start: number; end: number };

/** The notes one channel of one track plays: they become one Start stack. */
export type MidiPart = {
  // The track's name, or '' when the file gives none.
  name: string;
  isDrum: boolean;
  // The General MIDI program the channel plays, like 40 for a violin.
  program: number;
  notes: MidiNote[];
};

/** A tempo, meter or key from anywhere in the file: these are the same for every part. */
export type MidiChange = Extract<MidiEvent, { kind: 'tempo' | 'meter' | 'key' }>;

/** A MIDI file as parts to import, and its tempo, meter and key changes in time order. */
export type MidiParts = { ticksPerQuarter: number; parts: MidiPart[]; changes: MidiChange[] };

type NoteEvent = Extract<MidiEvent, { kind: 'note' }>;

// MIDI counts channels from 0, so General MIDI's drum channel 10 is 9.
const DRUM_CHANNEL = 9;
// A channel with no program change plays program 0, Acoustic Grand Piano.
const DEFAULT_PROGRAM = 0;

/** Every start of one key so far, in order; the first `endedCount` of them have ended. */
type KeyStarts = { starts: { start: number; velocity: number }[]; endedCount: number };

/** A channel's notes while its track is read, and the starts of each key. */
type ChannelNotes = {
  program: number | undefined;
  notes: MidiNote[];
  started: Map<number, KeyStarts>;
};

function channelOf(channels: Map<number, ChannelNotes>, channel: number): ChannelNotes {
  const found = channels.get(channel);
  if (found !== undefined) return found;
  const made: ChannelNotes = { program: undefined, notes: [], started: new Map() };
  channels.set(channel, made);
  return made;
}

// A note off ends the earliest note of its key still sounding, so a key struck twice ends in order.
function addNoteEvent(notes: ChannelNotes, { key, tick, velocity }: NoteEvent): void {
  const keyStarts = notes.started.get(key) ?? { starts: [], endedCount: 0 };
  notes.started.set(key, keyStarts);
  if (velocity > 0) {
    keyStarts.starts.push({ start: tick, velocity });
    return;
  }
  const started = keyStarts.starts[keyStarts.endedCount];
  if (started === undefined) return;
  keyStarts.endedCount += 1;
  notes.notes.push({ key, ...started, end: tick });
}

// A note the track never ends lasts to the track's last tick.
function endHangingNotes(notes: ChannelNotes, lastTick: number): void {
  for (const [key, { starts, endedCount }] of notes.started) {
    for (const started of starts.slice(endedCount)) {
      notes.notes.push({ key, ...started, end: lastTick });
    }
  }
}

function partsOfTrack(events: readonly MidiEvent[]): MidiPart[] {
  const channels = new Map<number, ChannelNotes>();
  let name = '';
  for (const event of events) {
    if (event.kind === 'name' && name === '') name = event.text.trim();
    if (event.kind === 'note') addNoteEvent(channelOf(channels, event.channel), event);
    // The first program change chooses the part's instrument; later changes are left out.
    if (event.kind === 'program') channelOf(channels, event.channel).program ??= event.program;
  }
  const lastTick = events.at(-1)?.tick ?? 0;
  return [...channels].flatMap(([channel, notes]) => {
    endHangingNotes(notes, lastTick);
    if (notes.notes.length === 0) return [];
    const sorted = notes.notes.toSorted((first, second) => first.start - second.start);
    const program = notes.program ?? DEFAULT_PROGRAM;
    return [{ name, isDrum: channel === DRUM_CHANNEL, program, notes: sorted }];
  });
}

function isMidiChange(event: MidiEvent): event is MidiChange {
  return event.kind === 'tempo' || event.kind === 'meter' || event.kind === 'key';
}

/** The parts of a MIDI file, one for each channel of each track that plays notes, and its song changes. */
export function findParts(file: MidiFile): MidiParts {
  const changes = file.tracks
    .flatMap((events) => events.filter(isMidiChange))
    .toSorted((first, second) => first.tick - second.tick);
  return {
    ticksPerQuarter: file.ticksPerQuarter,
    parts: file.tracks.flatMap(partsOfTrack),
    changes,
  };
}
