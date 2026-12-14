import { fractionToNumber, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { cellStarts, isDrumRuler } from './rulers';
import type { Ruler } from './rulers';

// The preview plays at the project's tempo, in quarter notes a minute: 4 of them make a whole note.
const QUARTER_NOTES_PER_WHOLE_NOTE = 4;
const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
const VOLUME = 50;
const CHANNEL = 'rhythm-maker';
// An instrument ruler plays middle C, as its saved notes do, in equal temperament from A4 = 440 Hz.
const MIDDLE_C_HZ = 261.6256;

/** Something the preview does at a moment, in seconds from the start of a pass. */
type Moment = { seconds: number; happen: () => void };

type Timer = ReturnType<typeof setTimeout>;

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

function secondsPerWholeNote(bpm: number): number {
  return (QUARTER_NOTES_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / bpm;
}

/** How many seconds a piece of this length lasts in the preview at this tempo. */
export function secondsOf(value: Fraction, bpm: number): number {
  return fractionToNumber(value) * secondsPerWholeNote(bpm);
}

/** How many whole notes fit in this many seconds of the preview at this tempo. */
export function wholeNotesIn(seconds: number, bpm: number): number {
  return seconds / secondsPerWholeNote(bpm);
}

/** Plays the ruler's sound once now, for this long: a drum's hit, or an instrument's middle C. */
export function playRulerSound(sound: SoundService, ruler: Ruler, seconds: number): void {
  const played = { channel: CHANNEL, instrument: ruler.sound, length: seconds, volume: VOLUME };
  if (isDrumRuler(ruler)) sound.hitNow(played);
  else sound.playNow({ ...played, hz: MIDDLE_C_HZ });
}

// Each piece lights up and plays its sound unless it is a rest.
function passMoments(
  sound: SoundService,
  ruler: Ruler,
  bpm: number,
  showPiece: (piece: number | undefined) => void,
): Moment[] {
  const starts = cellStarts(ruler).map((start) => secondsOf(start, bpm));
  return ruler.cells.map((cell, index) => ({
    seconds: starts[index] ?? 0,
    happen: () => {
      showPiece(index);
      if (!cell.isRest) playRulerSound(sound, ruler, secondsOf(cell.value, bpm));
    },
  }));
}

// A page timer is fine here: it is a preview in the tool, not program timing.
function later(timers: Set<Timer>, seconds: number, happen: () => void): void {
  const timer = setTimeout(() => {
    timers.delete(timer);
    happen();
  }, seconds * MILLISECONDS_PER_SECOND);
  timers.add(timer);
}

// Each pass is booked from the shared start, so rulers of different lengths stay together.
function loopRuler(
  timers: Set<Timer>,
  startedAt: number,
  passSeconds: number,
  moments: readonly Moment[],
): void {
  const playPass = (pass: number) => {
    const passStartsIn =
      pass * passSeconds - (performance.now() - startedAt) / MILLISECONDS_PER_SECOND;
    for (const moment of moments) later(timers, passStartsIn + moment.seconds, moment.happen);
    later(timers, passStartsIn + passSeconds, () => {
      playPass(pass + 1);
    });
  };
  playPass(0);
}

/** Plays these rulers together at the tempo, each going round again until stopped. `showPiece` tells which piece of which ruler sounds now. */
export function playRulers(
  sound: SoundService,
  bpm: number,
  rulers: readonly { index: number; ruler: Ruler }[],
  showPiece: (ruler: number, piece: number | undefined) => void,
): Playing {
  const timers = new Set<Timer>();
  const startedAt = performance.now();
  for (const { index, ruler } of rulers) {
    const moments = passMoments(sound, ruler, bpm, (piece) => {
      showPiece(index, piece);
    });
    const passSeconds = secondsOf(cellStarts(ruler).at(-1) ?? makeFraction(0, 1), bpm);
    loopRuler(timers, startedAt, passSeconds, moments);
  }
  return {
    stop() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      for (const { index } of rulers) showPiece(index, undefined);
    },
  };
}
