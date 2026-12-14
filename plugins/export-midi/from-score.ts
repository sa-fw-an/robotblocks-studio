import type { MeterNumbers } from '../score/services';
import type { KeyChange } from './key-changes';
import type { DrumKeyOf } from './sound-tracks';

/** What the MIDI file takes from the score service: the run's keys, each drum's General MIDI key, and the meter rule. */
export type FromScore = {
  keys: readonly KeyChange[];
  drumKeyOf: DrumKeyOf;
  meterNumbers: MeterNumbers;
};
