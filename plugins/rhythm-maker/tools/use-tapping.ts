import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicTempoService } from '../../music/services';
import type { PreviewStep, SoundService } from '../../sound/services';
import { playRulerSound } from '../playback';
import type { Ruler, RulerCell } from '../rulers';
import { cellsFromTaps } from '../tap-rhythm';

const COUNT_IN_BEATS = 4;
// The click stops by itself after this many beats, and what was tapped is kept.
const MOST_BEATS = 64;
// A first tap may come this many beats early and still count as the first beat.
const EARLIEST_TAP = -0.5;
const TAP_SECONDS = 0.1;
const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
// The click is a short high synth note, so it never sounds like the drum being tapped; the count-in is lower.
const CLICK = { channel: 'rhythm-maker/click', instrument: 'sound.electronic-synth' };
const CLICK_SECONDS = 0.05;
const CLICK_VOLUME = 40;
const CLICK_HZ = 1760;
const COUNT_IN_HZ = 880;

/** A rhythm being tapped: into which ruler, the count-in's number until it ends, and the pieces so far. */
export type Tapping = { ruler: number; countIn: number | undefined; cells: RulerCell[] };

// What is kept between beats, without drawing again: the last beat heard, when, and the taps, in beats after the first counted one.
type Take = {
  stopClick: () => void;
  beat: number;
  beatAt: number;
  secondsPerBeat: number;
  taps: number[];
  endBeats: number;
};

function clickSteps(secondsPerBeat: number): PreviewStep[] {
  return Array.from({ length: COUNT_IN_BEATS + MOST_BEATS }, (_unused, beat) => {
    const hz = beat < COUNT_IN_BEATS ? COUNT_IN_HZ : CLICK_HZ;
    const note = { ...CLICK, hz, length: CLICK_SECONDS, volume: CLICK_VOLUME };
    return { seconds: secondsPerBeat, notes: [note], hits: [] };
  });
}

// Measured from the last beat, so the tapper and the click never drift apart.
function beatsNow(take: Take): number {
  const seconds = (performance.now() - take.beatAt) / MILLISECONDS_PER_SECOND;
  return take.beat + seconds / take.secondsPerBeat;
}

type TappingSetup = {
  sound: SoundService;
  tempo: MusicTempoService;
  smallestLength: number;
  onDone: (ruler: number, cells: RulerCell[]) => void;
};

// The rhythm being tapped, as drawn and as kept between beats, and a stop that forgets both.
function useTake() {
  const [tapping, setTapping] = useState<Tapping | undefined>(undefined);
  const take = useRef<Take | undefined>(undefined);
  const cancel = useCallback(() => {
    const ended = take.current;
    take.current = undefined;
    ended?.stopClick();
    setTapping(undefined);
  }, []);
  useEffect(() => cancel, [cancel]);
  return { tapping, setTapping, take, cancel };
}

type TakeState = ReturnType<typeof useTake>;

// Starts the click. `onEnd` runs when its last beat has gone by.
function startTake({ setTapping, take }: TakeState, setup: TappingSetup, onEnd: () => void): Take {
  const secondsPerBeat = SECONDS_PER_MINUTE / setup.tempo.projectTempo();
  const showBeat = (step: number | undefined) => {
    if (take.current === undefined) return;
    if (step === undefined) {
      onEnd();
      return;
    }
    take.current.beat = step - COUNT_IN_BEATS;
    take.current.beatAt = performance.now();
    const countIn = step < COUNT_IN_BEATS ? COUNT_IN_BEATS - step : undefined;
    setTapping((old) => old && { ...old, countIn });
  };
  const stopClick = setup.sound.playPreview(clickSteps(secondsPerBeat), showBeat);
  const beatAt = performance.now();
  return { stopClick, beat: -COUNT_IN_BEATS, beatAt, secondsPerBeat, taps: [], endBeats: 0 };
}

/** Tapping a rhythm against a steady click at the project's tempo: a count-in of four, then each tap starts a piece. */
export function useTapping(setup: TappingSetup) {
  const state = useTake();
  const { tapping, setTapping, take, cancel } = state;

  const finish = () => {
    const done = take.current;
    if (done === undefined || tapping === undefined) return;
    cancel();
    const cells = cellsFromTaps(done.taps, done.endBeats, setup.smallestLength);
    if (cells.length > 0) setup.onDone(tapping.ruler, cells);
  };
  const finishNow = useRef(finish);
  finishNow.current = finish;

  const start = (ruler: number) => {
    cancel();
    setTapping({ ruler, countIn: COUNT_IN_BEATS, cells: [] });
    take.current = startTake(state, setup, () => {
      finishNow.current();
    });
  };
  const tap = (ruler: Ruler) => {
    const now = take.current;
    if (now === undefined || beatsNow(now) < EARLIEST_TAP) return;
    playRulerSound(setup.sound, ruler, TAP_SECONDS);
    now.endBeats = beatsNow(now);
    now.taps.push(now.endBeats);
    const cells = cellsFromTaps(now.taps, now.endBeats, setup.smallestLength);
    setTapping((old) => old && { ...old, cells });
  };
  // The last piece lasts as long as the last tap is held.
  const release = () => {
    if (take.current !== undefined) take.current.endBeats = beatsNow(take.current);
  };
  return { tapping, start, tap, release, finish, cancel };
}
