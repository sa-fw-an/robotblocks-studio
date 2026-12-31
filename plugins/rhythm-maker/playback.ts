import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import { cellStarts, isDrumRuler } from './rulers';
import type { Ruler } from './rulers';

const QUARTERS_PER_WHOLE_NOTE = 4;
// About this much is booked at a time.
const SECONDS_BOOKED = 1;
// Lengths come from project files, and one near 0 would book pieces without end. 1/256 at the fastest tempo lasts longer.
const SHORTEST_PIECE_SECONDS = 0.0005;
const VOLUME = 50;
const CHANNEL = 'rhythm-maker';
// An instrument ruler plays middle C, as its saved notes do, in equal temperament from A4 = 440 Hz.
const MIDDLE_C_HZ = 261.6256;

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

// How many seconds a piece of this length lasts in the preview.
function secondsOf(value: Fraction, tempo: MusicTempoService): number {
  return tempo.secondsOf(fractionToNumber(value) * QUARTERS_PER_WHOLE_NOTE);
}

type RulerSounds = Omit<PreviewStep, 'seconds'>;

// The ruler's sound, lasting this long: a drum's hit, or an instrument's middle C.
function rulerSounds(ruler: Ruler, seconds: number): RulerSounds {
  const played = { channel: CHANNEL, instrument: ruler.sound, length: seconds, volume: VOLUME };
  if (isDrumRuler(ruler)) return { notes: [], hits: [played] };
  return { notes: [{ ...played, hz: MIDDLE_C_HZ }], hits: [] };
}

/** Plays the ruler's sound once now, for this long. */
export function playRulerSound(sound: SoundService, ruler: Ruler, seconds: number): void {
  const { notes, hits } = rulerSounds(ruler, seconds);
  for (const note of notes) sound.playNow(note);
  for (const hit of hits) sound.hitNow(hit);
}

const SILENCE: RulerSounds = { notes: [], hits: [] };

/** One ruler going round: how long a pass lasts, and in seconds from its start when each piece sounds, and what. */
type Loop = {
  ruler: number;
  passSeconds: number;
  pieces: { startsAt: number; sounds: RulerSounds }[];
};

/** A piece of a ruler, in the pass it sounds in: `at` counts in seconds from the start of the first pass. */
type Moment = { at: number; ruler: number; piece: number; sounds: RulerSounds };

function makeLoop(index: number, ruler: Ruler, tempo: MusicTempoService): Loop {
  const starts = cellStarts(ruler).map((start) => secondsOf(start, tempo));
  const pieces = ruler.cells.map((cell, piece) => ({
    startsAt: starts[piece] ?? 0,
    sounds: cell.isRest ? SILENCE : rulerSounds(ruler, secondsOf(cell.value, tempo)),
  }));
  const passSeconds = Math.max(starts.at(-1) ?? 0, pieces.length * SHORTEST_PIECE_SECONDS);
  return { ruler: index, passSeconds, pieces };
}

// Each pass is counted from the shared start, so rulers of different lengths stay together.
function momentsBetween(loop: Loop, from: number, to: number): Moment[] {
  const { ruler, passSeconds, pieces } = loop;
  const moments: Moment[] = [];
  // One pass early, as a rounded division may land just after `from`.
  const firstPass = Math.max(0, Math.floor(from / passSeconds) - 1);
  for (let pass = firstPass; pass * passSeconds < to; pass += 1) {
    for (const [piece, { startsAt, sounds }] of pieces.entries()) {
      const at = pass * passSeconds + startsAt;
      if (at >= from && at < to) moments.push({ at, ruler, piece, sounds });
    }
  }
  return moments;
}

type ShowPiece = (ruler: number, piece: number | undefined) => void;

// The loops as a preview's steps, one for each moment, and what shows each step's piece.
function makeSteps(loops: readonly Loop[], showPiece: ShowPiece) {
  // The moments booked and not shown yet, by their step's place.
  const waiting = new Map<number, Moment>();
  let bookedTo = 0;
  let places = 0;
  const nextSteps = (): PreviewStep[] => {
    const from = bookedTo;
    bookedTo += SECONDS_BOOKED;
    const moments = loops
      .flatMap((loop) => momentsBetween(loop, from, bookedTo))
      .toSorted((first, second) => first.at - second.at);
    // A silent step first, up to the first moment.
    const steps = [{ seconds: (moments[0]?.at ?? bookedTo) - from, ...SILENCE }];
    for (const [index, moment] of moments.entries()) {
      waiting.set(places + steps.length, moment);
      steps.push({ seconds: (moments[index + 1]?.at ?? bookedTo) - moment.at, ...moment.sounds });
    }
    places += steps.length;
    return steps;
  };
  const showStep = (place: number | undefined) => {
    const moment = place === undefined ? undefined : waiting.get(place);
    if (place === undefined || moment === undefined) return;
    waiting.delete(place);
    showPiece(moment.ruler, moment.piece);
  };
  return { nextSteps, showStep };
}

/** Plays these rulers together at the project's tempo, each going round again until stopped. `showPiece` tells which piece of which ruler sounds now. */
export function playRulers(
  sound: SoundService,
  tempo: MusicTempoService,
  rulers: readonly { index: number; ruler: Ruler }[],
  showPiece: ShowPiece,
): Playing {
  const loops = rulers.map(({ index, ruler }) => makeLoop(index, ruler, tempo));
  const { nextSteps, showStep } = makeSteps(loops, showPiece);
  let isStopped = false;
  let stopSteps: () => void = () => undefined;
  // Every instrument first, as a piece may first sound long after the start.
  void sound.load(rulers.map(({ ruler }) => ruler.sound)).then(() => {
    if (!isStopped) stopSteps = sound.playPreview(nextSteps(), showStep, nextSteps);
  });
  return {
    stop() {
      isStopped = true;
      stopSteps();
      for (const { index } of rulers) showPiece(index, undefined);
    },
  };
}
