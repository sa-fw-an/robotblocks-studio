import type { NoteBooking, SoundClockService } from '../sound/services';
import type { Metronome } from './tempo-blocks';
import { beatsGoneBy, clickTempo, secondsPerBeat } from './tempo-model';

// A short high synth note ticks, so the tool works without the drums plugin.
export const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'tempo-tool';
const CLICK: Omit<NoteBooking, 'at'> = {
  channel: CLICK_CHANNEL,
  instrument: CLICK_INSTRUMENT,
  hz: 1760,
  length: 0.05,
  volume: 40,
};
// Clicks are booked this far ahead, so a page busy for less than this never makes them late.
const LOOK_AHEAD_SECONDS = 0.5;
// The sound clock moves on in small steps, so it is followed slowly. Further off than this, it stopped or jumped.
const FOLLOW_SHARE = 0.05;
const JUMP_SECONDS = 0.05;

/** One metronome while it plays: the beats it has played, the next beat to book, and when the clicks booked for it sound. */
type PlayingMetronome = { bpm: number; beats: number; nextBeat: number; booked: number[] };

/** Clicks on the beats of every metronome, on the sound clock. */
export type ClickPlayer = {
  /** Moves on to this page time, in seconds, books the clicks coming up, and gives the beats each metronome has played. */
  moveTo(pageTime: number, metronomes: readonly Metronome[]): readonly number[];
  /** Cancels every click that has not sounded. */
  stop(): void;
};

// Takes the metronome's clicks up to the look-ahead. A beat missed by a page busy for longer clicks at once, but only the last one.
function takeClicks(metronome: PlayingMetronome, now: number): number[] {
  const { bpm, beats } = metronome;
  const clicks: number[] = [];
  metronome.nextBeat = Math.max(metronome.nextBeat, Math.floor(beats));
  for (;;) {
    const at = now + (metronome.nextBeat - beats) * secondsPerBeat(bpm);
    if (at >= now + LOOK_AHEAD_SECONDS) break;
    clicks.push(at);
    metronome.nextBeat += 1;
  }
  metronome.booked.push(...clicks);
  return clicks;
}

function isChanged(playing: readonly PlayingMetronome[], tempos: readonly number[]) {
  if (playing.length !== tempos.length) return true;
  return tempos.some((bpm, index) => playing[index]?.bpm !== bpm);
}

/** Starts a player whose first clicks sound at the first `moveTo`. */
export function makeClickPlayer(clock: SoundClockService, pageTime: number): ClickPlayer {
  let playing: PlayingMetronome[] = [];
  // How far the sound clock is ahead of the page's.
  let offset = clock.now() - pageTime;
  let last = pageTime + offset;
  return {
    moveTo(page, metronomes) {
      const heard = clock.now();
      const drift = heard - page - offset;
      offset += Math.abs(drift) > JUMP_SECONDS ? drift : drift * FOLLOW_SHARE;
      const now = page + offset;
      const gone = now - last;
      last = now;
      for (const each of playing) each.booked = each.booked.filter((at) => at > heard);
      const tempos = metronomes.map(({ bpm }) => clickTempo(bpm));
      // The clicks still to come are booked again at the new tempo.
      if (isChanged(playing, tempos)) {
        clock.cancelBooked([CLICK_CHANNEL]);
        for (const each of playing) each.nextBeat -= each.booked.splice(0).length;
      }
      playing = tempos.map((bpm, index) => {
        const before = playing[index];
        if (before === undefined) return { bpm, beats: 0, nextBeat: 0, booked: [] };
        return { ...before, bpm, beats: before.beats + beatsGoneBy(gone, bpm) };
      });
      const clicks = playing.flatMap((each) => takeClicks(each, now));
      for (const at of clicks.toSorted((first, second) => first - second)) {
        clock.book({ notes: [CLICK], hits: [] }, at);
      }
      return playing.map(({ beats }) => beats);
    },
    stop() {
      clock.cancelBooked([CLICK_CHANNEL]);
    },
  };
}
