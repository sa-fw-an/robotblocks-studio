import type { Booking } from '@rbs/plugin-api';
import type { HitBooking, NoteBooking } from '../sound/services';
import { BEND_SEMITONES, bendSetup, NO_BEND, spreadBends } from './bend-channels';
import type { PlacedSound, TickSound } from './bend-channels';
import type { MidiEvent } from './midi-file';
import { trackNameEvents } from './track-names';

/** One sound to write: its MIDI key, its pitch bend, and its run times in seconds. */
type MidiSound = { key: number; bend: number; at: number; length: number; volume: number };

/** The sounds of one channel of the sound service: one thread playing one instrument. */
type SoundTrack = { channel: string; instrument: string; isDrum: boolean; sounds: MidiSound[] };

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const PROGRAM_CHANGE = 0xc0;
// MIDI counts channels from 0, so General MIDI's drum channel 10 is 9.
const DRUM_CHANNEL = 9;
const MIDI_CHANNELS = 16;
const MIDDLE_A_KEY = 69;
const MIDDLE_A_HZ = 440;
const SEMITONES_PER_OCTAVE = 12;
const HIGHEST_KEY = 127;
// Closer than a hundredth of a semitone sounds in tune, so it needs no bend.
const IN_TUNE_SEMITONES = 0.01;
const LOUDEST_VOLUME = 100;
const HIGHEST_VELOCITY = 127;

// Pitches between MIDI keys play the nearest key, bent to the pitch.
function keyAndBend(hz: number): { key: number; bend: number } {
  const exactKey = MIDDLE_A_KEY + SEMITONES_PER_OCTAVE * Math.log2(hz / MIDDLE_A_HZ);
  const key = Math.round(exactKey);
  const offKey = exactKey - key;
  if (Math.abs(offKey) < IN_TUNE_SEMITONES) return { key, bend: NO_BEND };
  return { key, bend: Math.round(NO_BEND + (offKey / BEND_SEMITONES) * NO_BEND) };
}

/** The General MIDI drum key a drum sound plays as, like 38 for `drums.snare`. */
export type DrumKeyOf = (instrument: string) => number;

/** The General MIDI program an instrument plays as, like 40 for `sound.violin`. */
export type ProgramOf = (instrument: string) => number;

/** How each drum and instrument is written in General MIDI, from the score service. */
type GeneralMidi = { drumKeyOf: DrumKeyOf; programOf: ProgramOf };

// A MIDI file has no mixer, so a stack turned down in the Mixer is written with softer notes.
function mixedVolume({ volume, mixVolume = LOUDEST_VOLUME }: HitBooking | NoteBooking): number {
  return (volume * mixVolume) / LOUDEST_VOLUME;
}

function hitSound(hit: HitBooking, drumKeyOf: DrumKeyOf): MidiSound {
  const key = drumKeyOf(hit.instrument);
  return { key, bend: NO_BEND, at: hit.at, length: hit.length, volume: mixedVolume(hit) };
}

function noteSound(note: NoteBooking): MidiSound {
  return { ...keyAndBend(note.hz), at: note.at, length: note.length, volume: mixedVolume(note) };
}

/** How many notes are too high for a MIDI file, whose highest is G9. */
export function countTooHigh(bookings: readonly Booking[]): number {
  return bookings.filter((booking) => {
    if (booking.name !== 'sound.note') return false;
    // The sound plugin records exactly NoteBooking under this name.
    const sound = noteSound(booking.data as NoteBooking);
    return sound.key > HIGHEST_KEY && sound.volume > 0;
  }).length;
}

type Tracks = Map<string, SoundTrack>;

function addSound(
  tracks: Tracks,
  booked: HitBooking | NoteBooking,
  sound: MidiSound,
  isDrum: boolean,
): void {
  // A pitch MIDI has no key for can't be written; a silent sound would play at velocity 1.
  if (sound.key < 0 || sound.key > HIGHEST_KEY || sound.volume <= 0) return;
  const track = tracks.get(booked.channel) ?? {
    channel: booked.channel,
    instrument: booked.instrument,
    isDrum,
    sounds: [],
  };
  track.sounds.push(sound);
  tracks.set(booked.channel, track);
}

// One track per channel of the sound service, in the order the channels first sound.
function groupByChannel(bookings: readonly Booking[], drumKeyOf: DrumKeyOf): SoundTrack[] {
  const tracks: Tracks = new Map();
  for (const booking of bookings) {
    // The sound plugin records exactly HitBooking and NoteBooking under these names.
    if (booking.name === 'sound.hit') {
      const hit = booking.data as HitBooking;
      addSound(tracks, hit, hitSound(hit, drumKeyOf), true);
    }
    if (booking.name === 'sound.note') {
      const note = booking.data as NoteBooking;
      addSound(tracks, note, noteSound(note), false);
    }
  }
  return [...tracks.values()];
}

// Volume 0 to 100 becomes velocity 1 to 127; velocity 0 would mean "note off".
function velocityOf(volume: number): number {
  const velocity = Math.round((volume / LOUDEST_VOLUME) * HIGHEST_VELOCITY);
  return Math.min(Math.max(velocity, 1), HIGHEST_VELOCITY);
}

// At one tick, a note ends before the next one starts, so a repeated key is heard twice.
function inPlayOrder(first: MidiEvent, second: MidiEvent): number {
  const isOff = (event: MidiEvent): number => (((event.bytes[0] ?? 0) & 0xf0) === NOTE_OFF ? 0 : 1);
  return first.tick - second.tick || isOff(first) - isOff(second);
}

function tickSounds(track: SoundTrack, tickAt: (seconds: number) => number): TickSound[] {
  return track.sounds.map(({ key, bend, at, length, volume }) => {
    const start = tickAt(at);
    const end = Math.max(tickAt(at + length), start + 1);
    return { key, bend, velocity: velocityOf(volume), start, end };
  });
}

function trackEvents(opening: readonly MidiEvent[], placed: readonly PlacedSound[]): MidiEvent[] {
  const events = placed.flatMap(({ sound, channel, before }) => [
    ...before,
    { tick: sound.start, bytes: [NOTE_ON | channel, sound.key, sound.velocity] },
    { tick: sound.end, bytes: [NOTE_OFF | channel, sound.key, 0] },
  ]);
  return [...opening, ...events].sort(inPlayOrder);
}

function onOneChannel(sounds: readonly TickSound[], channel: number): PlacedSound[] {
  return sounds.map((sound) => ({ sound, channel, before: [] }));
}

// Every channel the track plays on starts with its instrument, so a chord spread over channels sounds as one.
function tunedEvents(
  sounds: readonly TickSound[],
  program: number,
  home: number,
  spareChannels: number[],
): MidiEvent[] {
  const isBent = sounds.some((sound) => sound.bend !== NO_BEND);
  const placed = isBent ? spreadBends(sounds, home, spareChannels) : onOneChannel(sounds, home);
  const channels = [...new Set(placed.map(({ channel }) => channel))];
  const opening = channels.flatMap((channel): MidiEvent[] => [
    { tick: 0, bytes: [PROGRAM_CHANGE | channel, program] },
    ...(isBent ? bendSetup(channel) : []),
  ]);
  return trackEvents(opening, placed);
}

const TUNED_CHANNELS = Array.from({ length: MIDI_CHANNELS }, (_unused, channel) => channel).filter(
  (channel) => channel !== DRUM_CHANNEL,
);

/** One MIDI track for each thread and instrument, from a render's sound bookings, with drums on channel 10, named after its thread by `threadNames`. */
export function soundTracks(
  bookings: readonly Booking[],
  tickAt: (seconds: number) => number,
  generalMidi: GeneralMidi,
  threadNames: ReadonlyMap<string, string>,
): MidiEvent[][] {
  const tracks = groupByChannel(bookings, generalMidi.drumKeyOf);
  // Each tuned track has a channel of its own; after 15, they share.
  const spareChannels = TUNED_CHANNELS.slice(tracks.filter((track) => !track.isDrum).length);
  let tunedCount = 0;
  return tracks.map((track) => {
    // A channel starts with its thread's id and a slash, like `3/sound.piano`.
    const nameEvents = trackNameEvents(threadNames.get(track.channel.split('/')[0] ?? '') ?? '');
    const sounds = tickSounds(track, tickAt);
    if (track.isDrum) return trackEvents(nameEvents, onOneChannel(sounds, DRUM_CHANNEL));
    const home = TUNED_CHANNELS[tunedCount % TUNED_CHANNELS.length] ?? 0;
    tunedCount += 1;
    const program = generalMidi.programOf(track.instrument);
    return [...nameEvents, ...tunedEvents(sounds, program, home, spareChannels)];
  });
}
