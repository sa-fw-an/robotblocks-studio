import type { EngineApi, TimeApi } from '@rbs/plugin-api';
import type { InstrumentSource } from './services';
import type { SoundOutput } from './sound-output';
import type { Voice } from './voices';

// Only these parts of the clock and the engine are used, so an offline render can hand in its own.
export type SoundTime = Pick<TimeApi, 'now' | 'toClockTime' | 'startedAt' | 'isSkipped'>;
export type SoundEngine = Pick<EngineApi, 'isRendering' | 'record' | 'holdRunUntil'>;

/** What the sound service keeps: its clock, engine and output, the instruments, and the voices booked. */
export type SoundState = {
  time: SoundTime;
  engine: SoundEngine;
  output: SoundOutput;
  registered: Map<string, InstrumentSource>;
  // What each loaded instrument plays: its own source, or the fallback when its files failed.
  loaded: Map<string, InstrumentSource>;
  // The instruments whose files failed, which the next load tries again.
  failed: Set<string>;
  // Each instrument's load, so two asks for one instrument fetch its files once.
  loading: Map<string, Promise<boolean>>;
  // How long each loaded recording lasts, in seconds.
  recordingSeconds: Map<string, number>;
  voices: Voice[];
  // How many instruments are loading mid-run. Until none are, bookings wait in `waiting`.
  // Stop starts a fresh count, so a load from a stopped run never holds up the next run.
  midRun: { loads: number; waiting: (() => void)[] };
  quiet: Promise<void>;
};

/** A fresh sound service state, with nothing added, loaded or booked. */
export function makeState(time: SoundTime, engine: SoundEngine, output: SoundOutput): SoundState {
  return {
    time,
    engine,
    output,
    registered: new Map(),
    loaded: new Map(),
    failed: new Set(),
    loading: new Map(),
    recordingSeconds: new Map(),
    voices: [],
    midRun: { loads: 0, waiting: [] },
    quiet: Promise.resolve(),
  };
}
