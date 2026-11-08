/** A source of "now" for a run, in seconds. The sound plugin hands over the audio clock. */
export type Clock = {
  /** Seconds. Never goes backwards. */
  now(): number;
  /** Resolves to true when the clock can be used, for example once audio is unlocked. */
  ready(): Promise<boolean>;
  /** Seconds from "booked" to "heard"; 0 if the browser doesn't report it. */
  outputDelay(): number;
};

/** The run's clock, for plugins that book things at exact times. */
export type TimeApi = {
  /** Clock time now, in seconds. */
  now(): number;
  /** Turns a run time into clock time: clock time = run time + offset. */
  toClockTime(runTime: number): number;
  /** Makes this clock the master clock from the next run on. Only the sound plugin calls it. */
  provideClock(clock: Clock): void;
  /** Books a change to the picture at a run time, so it shows with the sound booked at that time. */
  bookVisual(runTime: number, show: () => void): void;
};
