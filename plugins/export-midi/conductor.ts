import { isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainValue, SentMessage } from '@rbs/plugin-api';
import type { MeterNumbers } from '../score/services';
import type { FromScore } from './from-score';
import type { KeyChange } from './key-changes';
import type { MidiEvent } from './midi-file';
import { tickAt } from './tempo-map';
import type { TempoChange, TempoStep } from './tempo-map';

/** A time signature, like 6/8. */
export type Meter = { numerator: number; denominator: number };

const MICROSECONDS_PER_MINUTE = 60_000_000;
const SET_TEMPO = [0xff, 0x51, 0x03];
const TIME_SIGNATURE = [0xff, 0x58, 0x04];
const KEY_SIGNATURE = [0xff, 0x59, 0x02];
// The usual metronome click: 24 MIDI clocks, and 8 thirty-second notes to a quarter note.
const CLOCKS_PER_CLICK = 24;
const THIRTY_SECONDS_PER_QUARTER = 8;

// Messages come from the music plugin, so each field is checked before it is used.
function numberIn(data: PlainValue, field: string): number | undefined {
  if (!isPlainObject(data)) return undefined;
  const value = data[field];
  return typeof value === 'number' ? value : undefined;
}

function textIn(data: PlainValue, field: string): string | undefined {
  if (!isPlainObject(data)) return undefined;
  const value = data[field];
  return typeof value === 'string' ? value : undefined;
}

/** Every `music.tempoChanged` message of a render, as tempo changes in run-time order. */
export function tempoChangesIn(messages: readonly SentMessage[]): TempoChange[] {
  return messages.flatMap((message) => {
    const bpm = numberIn(message.data, 'bpm');
    if (message.name !== 'music.tempoChanged' || bpm === undefined) return [];
    return [{ seconds: message.runTime ?? 0, quartersPerMinute: bpm }];
  });
}

/** A meter written like `4/4`, or undefined when MIDI can't write it: its bottom number must be 1, 2, 4, 8… */
export function readMeter(text: string): Meter | undefined {
  const [numerator, denominator] = text.split('/').map(Number);
  if (numerator === undefined || denominator === undefined) return undefined;
  if (!Number.isInteger(numerator) || numerator < 1) return undefined;
  if (denominator < 1 || !Number.isInteger(Math.log2(denominator))) return undefined;
  return { numerator, denominator };
}

// The score service's rule gives the numbers, like 6/8 for 2 beats of 3/8.
function meterOf(data: PlainValue, meterNumbers: MeterNumbers): Meter | undefined {
  const beatsPerBar = numberIn(data, 'beatsPerBar');
  const beatText = textIn(data, 'beatValue');
  const beatValue = beatText === undefined ? undefined : readFraction(beatText);
  if (beatsPerBar === undefined || beatValue === undefined) return undefined;
  const { top, bottom } = meterNumbers({ beatsPerBar, beatValue });
  return readMeter(`${String(top)}/${String(bottom)}`);
}

function tempoEvent(step: TempoStep): MidiEvent {
  const microseconds = Math.round(MICROSECONDS_PER_MINUTE / step.quartersPerMinute);
  const bytes = [(microseconds >>> 16) & 0xff, (microseconds >>> 8) & 0xff, microseconds & 0xff];
  return { tick: step.tick, bytes: [...SET_TEMPO, ...bytes] };
}

function meterEvent(tick: number, meter: Meter): MidiEvent {
  const bytes = [meter.numerator, Math.log2(meter.denominator)];
  return {
    tick,
    bytes: [...TIME_SIGNATURE, ...bytes, CLOCKS_PER_CLICK, THIRTY_SECONDS_PER_QUARTER],
  };
}

function meterEvents(
  messages: readonly SentMessage[],
  tempoMap: readonly TempoStep[],
  startMeter: Meter,
  meterNumbers: MeterNumbers,
): MidiEvent[] {
  const events = [meterEvent(0, startMeter)];
  for (const message of messages) {
    const isMeter = message.name === 'music.meterChanged';
    const meter = isMeter ? meterOf(message.data, meterNumbers) : undefined;
    if (meter === undefined) continue;
    const event = meterEvent(tickAt(tempoMap, message.runTime ?? 0), meter);
    // Two meters on one tick: the later one wins.
    if (events.at(-1)?.tick === event.tick) events.pop();
    events.push(event);
  }
  return events;
}

// MIDI writes flats as a negative byte, so -2 is 0xfe.
function keyEvent(tick: number, key: KeyChange): MidiEvent {
  return { tick, bytes: [...KEY_SIGNATURE, key.fifths & 0xff, key.isMinor ? 1 : 0] };
}

function keyEvents(keys: readonly KeyChange[], tempoMap: readonly TempoStep[]): MidiEvent[] {
  const events: MidiEvent[] = [];
  for (const key of keys) {
    const event = keyEvent(tickAt(tempoMap, key.seconds), key);
    // Two keys on one tick: the later one wins.
    if (events.at(-1)?.tick === event.tick) events.pop();
    events.push(event);
  }
  return events;
}

/** The first track: every tempo, meter and key of the run, in tick order. */
export function conductorTrack(
  messages: readonly SentMessage[],
  tempoMap: readonly TempoStep[],
  startMeter: Meter,
  fromScore: Pick<FromScore, 'keys' | 'meterNumbers'>,
): MidiEvent[] {
  const events = [
    ...tempoMap.map(tempoEvent),
    ...meterEvents(messages, tempoMap, startMeter, fromScore.meterNumbers),
    ...keyEvents(fromScore.keys, tempoMap),
  ];
  return events.sort((first, second) => first.tick - second.tick);
}
