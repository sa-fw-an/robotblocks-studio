import type { NoteBooking, SoundClockService, SoundService } from '../sound/services';
import { countInTimes, takeDueSounds } from './practice';
import type { Practice } from './practice';
import type { PracticeSong, SongSound } from './song';

type SongNoteBooking = Omit<NoteBooking, 'at'>;
type Services = { sound: SoundService; clock: SoundClockService };

// Channels that start with a number belong to the running program, so the song's get this in front.
const CHANNEL_START = 'play-along/song';
const CLICK_CHANNEL = 'play-along/click';
// The click is the simplest sound there is, so it is ready at once and mixes with no instrument.
const CLICK = {
  channel: CLICK_CHANNEL,
  instrument: 'sound.electronic-synth',
  length: 0.05,
  volume: 45,
};
const FIRST_CLICK_HZ = 1760;
const CLICK_HZ = 880;
// A person's own part sounds this loud under what they play, enough to follow and not to cover it.
const OWN_PART_SHARE = 0.35;

function bookingOf(sound: SongSound) {
  return sound.kind === 'note' ? sound.note : sound.hit;
}

function channelOf(sound: SongSound): string {
  return `${CHANNEL_START}/${bookingOf(sound).channel}`;
}

/** Every instrument the song needs, to load before it plays. */
export function instrumentsOf({ sounds, notes }: PracticeSong): string[] {
  const names = [...sounds.map(bookingOf), ...notes].map(({ instrument }) => instrument);
  return [...new Set([CLICK.instrument, ...names])];
}

// At half speed everything lasts twice as long, a slide from one pitch to another too.
function noteAtSpeed({ endVolume, glide, ...note }: SongNoteBooking, speed: number, share: number) {
  return {
    ...{ ...note, length: note.length / speed, volume: note.volume * share },
    ...(endVolume !== undefined && { endVolume: endVolume * share }),
    ...(glide !== undefined && { glide: { ...glide, seconds: glide.seconds / speed } }),
  };
}

/** Books the sounds due now: the other parts as written, and the person's own pitches softly or not at all. Their own drums sound as written, as no key plays them. */
export function bookDue(
  clock: SoundClockService,
  practice: Practice,
  settings: { isPartHeard: boolean; isWaitMode: boolean },
): void {
  const { speed } = practice.line;
  for (const { sound, at } of takeDueSounds(practice, clock.now(), settings.isWaitMode)) {
    const channel = channelOf(sound);
    if (sound.kind === 'hit') {
      const hit = { ...sound.hit, channel, length: sound.hit.length / speed };
      clock.book({ notes: [], hits: [hit] }, at);
      continue;
    }
    const isOwn = sound.stack === practice.song.stack;
    if (isOwn && !settings.isPartHeard) continue;
    const note = noteAtSpeed(sound.note, speed, isOwn ? OWN_PART_SHARE : 1);
    clock.book({ notes: [{ ...note, channel }], hits: [] }, at);
  }
}

/** Books the clicks of the count-in, the first one higher. */
export function bookClicks(clock: SoundClockService, practice: Practice): void {
  countInTimes(practice).forEach((at, index) => {
    const hz = index === 0 ? FIRST_CLICK_HZ : CLICK_HZ;
    clock.book({ notes: [{ ...CLICK, hz }], hits: [] }, at);
  });
}

/** Drops what is booked and has not started, and gives back the channels it was on. */
export function cancelSounds({ clock }: Services, { sounds }: PracticeSong): string[] {
  const channels = [...new Set([CLICK_CHANNEL, ...sounds.map(channelOf)])];
  clock.cancelBooked(channels);
  return channels;
}

/** Drops what is booked and fades out what sounds now. */
export function quieten(services: Services, song: PracticeSong): void {
  for (const channel of cancelSounds(services, song)) services.sound.releaseNow(channel);
}
