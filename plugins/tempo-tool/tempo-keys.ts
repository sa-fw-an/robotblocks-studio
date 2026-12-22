import { fasterTempo, keepTempo, slowerTempo } from './tempo-model';

/** What a key does to a metronome: taps its beat, or sets a tempo. */
export type TempoKey = 'tap' | number;

type Press = Pick<
  KeyboardEvent,
  'code' | 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey' | 'repeat'
>;

/** What a key press does: T taps, Up and Down change the tempo by 1, and with Shift by a tenth. */
export function readTempoKey(press: Press, bpm: number): TempoKey | undefined {
  if (press.altKey || press.ctrlKey || press.metaKey) return undefined;
  // `code` is the key's place, so T works on a keyboard with other letters too.
  if (press.code === 'KeyT') return press.repeat ? undefined : 'tap';
  if (press.key === 'ArrowUp') return press.shiftKey ? fasterTempo(bpm) : keepTempo(bpm + 1);
  if (press.key === 'ArrowDown') return press.shiftKey ? slowerTempo(bpm) : keepTempo(bpm - 1);
  return undefined;
}
