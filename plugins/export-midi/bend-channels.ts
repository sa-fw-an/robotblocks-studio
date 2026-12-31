import type { MidiEvent } from './midi-file';

/** A bend of 8192 is none. */
export const NO_BEND = 8192;
/** General MIDI bends up to 2 semitones each way. */
export const BEND_SEMITONES = 2;
const PITCH_BEND = 0xe0;
const CONTROLLER = 0xb0;
const VOLUME = 7;
// The volume General MIDI starts every channel at.
const USUAL_VOLUME = 100;

/** A sound on its ticks: its MIDI key, its pitch bend and its velocity. */
export type TickSound = { key: number; bend: number; velocity: number; start: number; end: number };

/** A sound on its channel, and the bend event the channel needs just before it, if any. */
export type PlacedSound = { sound: TickSound; channel: number; before: MidiEvent[] };

/** A channel a track plays on: its bend so far, and the tick its last sound ends on. */
type BendChannel = { channel: number; bend: number; end: number };

function bendEvent(tick: number, channel: number, bend: number): MidiEvent {
  return { tick, bytes: [PITCH_BEND | channel, bend & 0x7f, bend >>> 7] };
}

/** The volume and the bend range at the start of a channel that bends, so every channel of a track sounds alike. */
export function bendSetup(channel: number): MidiEvent[] {
  // Controllers 101 and 100 at 0 choose the bend range; 6 and 38 set its semitones and cents.
  const controls = [
    [VOLUME, USUAL_VOLUME],
    [101, 0],
    [100, 0],
    [6, BEND_SEMITONES],
    [38, 0],
  ];
  return controls.map((control) => ({ tick: 0, bytes: [CONTROLLER | channel, ...control] }));
}

// A bend moves every note its channel is sounding, so only a silent channel may change its bend.
function canPlay(on: BendChannel, sound: TickSound): boolean {
  return on.end <= sound.start || on.bend === sound.bend;
}

function closestBend(channels: readonly BendChannel[], bend: number): BendChannel {
  const distance = (on: BendChannel): number => Math.abs(on.bend - bend);
  return channels.reduce((closest, on) => (distance(on) < distance(closest) ? on : closest));
}

// With no spare channel left, a sound takes the closest bend, so it never moves the notes already sounding.
function channelFor(
  channels: BendChannel[],
  sound: TickSound,
  spareChannels: number[],
): BendChannel {
  const ready = channels.find((on) => canPlay(on, sound));
  if (ready !== undefined) return ready;
  const spare = spareChannels.shift();
  if (spare === undefined) return closestBend(channels, sound.bend);
  const opened = { channel: spare, bend: NO_BEND, end: 0 };
  channels.push(opened);
  return opened;
}

/** The sounds of a track with bends, in start order, each on a channel where its bend moves no other sound. Takes the channels it needs beyond `home` out of `spareChannels`. */
export function spreadBends(
  sounds: readonly TickSound[],
  home: number,
  spareChannels: number[],
): PlacedSound[] {
  const channels: BendChannel[] = [{ channel: home, bend: NO_BEND, end: 0 }];
  const inOrder = sounds.toSorted((first, second) => first.start - second.start);
  return inOrder.map((sound) => {
    const on = channelFor(channels, sound, spareChannels);
    const isNewBend = on.end <= sound.start && on.bend !== sound.bend;
    if (isNewBend) on.bend = sound.bend;
    on.end = Math.max(on.end, sound.end);
    const before = isNewBend ? [bendEvent(sound.start, on.channel, on.bend)] : [];
    return { sound, channel: on.channel, before };
  });
}
