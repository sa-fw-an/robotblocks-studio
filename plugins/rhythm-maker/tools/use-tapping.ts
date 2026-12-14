import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { playRulerSound, secondsOf, wholeNotesIn } from '../playback';
import type { Ruler } from '../rulers';

// Tapping counts in with four hits across the piece, then listens for taps for as long as the piece lasts.
const COUNT_IN_HITS = 4;
const TAP_HIT_SECONDS = 0.1;
const MILLISECONDS_PER_SECOND = 1000;

/** The piece being tapped, and whether the count-in is over and taps count. */
export type Tapping = { ruler: number; piece: number; isListening: boolean };

/** Hands back the taps, in whole notes after the piece starts, when the listening ends. */
type TapsDone = (ruler: number, piece: number, taps: number[]) => void;

type Timer = ReturnType<typeof setTimeout>;

// A page timer is fine here: it is the tool's own count-in, not program timing.
function later(timers: Timer[], seconds: number, happen: () => void): void {
  timers.push(setTimeout(happen, seconds * MILLISECONDS_PER_SECOND));
}

function countIn(sound: SoundService, ruler: Ruler, seconds: number, timers: Timer[]): void {
  for (let hit = 0; hit < COUNT_IN_HITS; hit++) {
    later(timers, (seconds * hit) / COUNT_IN_HITS, () => {
      playRulerSound(sound, ruler, TAP_HIT_SECONDS);
    });
  }
}

/** Tap mode: a count-in on the piece's sound at the project's tempo, then each tap on the piece is kept until it ends. */
export function useTapping(sound: SoundService, tempo: MusicTempoService, onDone: TapsDone) {
  const [tapping, setTapping] = useState<Tapping | undefined>(undefined);
  const timers = useRef<Timer[]>([]);
  // Each tap, in seconds after the listening started.
  const taps = useRef<number[]>([]);
  const listenedFrom = useRef(0);

  const cancel = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
    setTapping(undefined);
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = (ruler: Ruler, rulerIndex: number, piece: number) => {
    const cell = ruler.cells[piece];
    if (cell === undefined || cell.isRest) return;
    cancel();
    const bpm = tempo.projectTempo();
    const seconds = secondsOf(cell.value, bpm);
    setTapping({ ruler: rulerIndex, piece, isListening: false });
    countIn(sound, ruler, seconds, timers.current);
    later(timers.current, seconds, () => {
      taps.current = [];
      listenedFrom.current = performance.now();
      setTapping({ ruler: rulerIndex, piece, isListening: true });
    });
    later(timers.current, seconds * 2, () => {
      const wholeNotes = taps.current.map((tapSeconds) => wholeNotesIn(tapSeconds, bpm));
      onDone(rulerIndex, piece, wholeNotes);
      cancel();
    });
  };
  const tap = (ruler: Ruler) => {
    taps.current.push((performance.now() - listenedFrom.current) / MILLISECONDS_PER_SECOND);
    playRulerSound(sound, ruler, TAP_HIT_SECONDS);
  };
  return { tapping, start, tap };
}
