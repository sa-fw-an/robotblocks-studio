import { fractionToNumber, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, SentMessage } from '@rbs/plugin-api';
import { secondsFor } from './beat-time';
import type {
  MusicBarsService,
  MusicSettingsService,
  PlayedBar,
  ReceivedNotePlayed,
} from './services';

// A meter as bars need it: how many beats a bar has, and how long the bar is in whole notes.
type BarMeter = { beats: number; barLength: number };

/** The meter, tempo and pickup a thread starts with. `secondsPerWhole` is how long a whole note lasts. */
export type BarStart = { meter: BarMeter; secondsPerWhole: number; pickup: number };

// A moment of a thread's music: how many whole notes it has played by then, and the song time.
type Point = { place: number; at: number };
type MeterChange = BarMeter & { place: number };

const WHOLE_NOTE = { top: 1, bottom: 1 };
// Places are sums of note values, so two this close are the same.
const SAME_PLACE = 1e-6;
// Adding up note lengths leaves tiny differences, so two times this close are the same.
const SAME_TIME_SECONDS = 0.001;
// A silly tempo or meter could ask for millions of bars.
const MOST_BARS = 5000;

function numberOf(value: PlainValue | undefined): number | undefined {
  const fraction = typeof value === 'string' ? readFraction(value) : undefined;
  return fraction === undefined ? undefined : fractionToNumber(fraction);
}

function readMeterChange(data: PlainObject): BarMeter | undefined {
  const beatValue = numberOf(data.beatValue);
  if (typeof data.beatsPerBar !== 'number' || beatValue === undefined) return undefined;
  const barLength = data.beatsPerBar * beatValue;
  return barLength > SAME_PLACE ? { beats: data.beatsPerBar, barLength } : undefined;
}

// A note gives two points: where it starts and where it ends.
function readPoints(data: ReceivedNotePlayed): Point[] {
  const place = numberOf(data.wholeNotesPlayed);
  const value = numberOf(data.noteValue);
  const { start, length } = data;
  if (place === undefined || value === undefined || value <= 0) return [];
  if (typeof start !== 'number' || typeof length !== 'number') return [];
  return [
    { place, at: start },
    { place: place + value, at: start + length },
  ];
}

// A meter set between two notes counts from the note after it.
function readThread(messages: readonly SentMessage[], first: BarMeter) {
  const points: Point[] = [];
  const meters: MeterChange[] = [{ ...first, place: 0 }];
  let waiting: BarMeter | undefined;
  for (const { name, data } of messages) {
    if (!isPlainObject(data)) continue;
    if (name === 'music.meterChanged') waiting = readMeterChange(data) ?? waiting;
    const [start, end] = name === 'music.notePlayed' ? readPoints(data) : [];
    if (start === undefined || end === undefined) continue;
    points.push(start, end);
    if (waiting !== undefined) meters.push({ ...waiting, place: start.place });
    waiting = undefined;
  }
  return { points, meters };
}

// The song time of each place, asked for in rising order. Between two points the music moves evenly.
function makeTimeFinder(points: readonly Point[], secondsPerWhole: number) {
  let next = 0;
  return (place: number): number => {
    while (next < points.length && (points[next]?.place ?? 0) < place - SAME_PLACE) next += 1;
    const after = points[next];
    const before = points[next - 1];
    if (after === undefined) {
      const last = before ?? { place: 0, at: 0 };
      return last.at + (place - last.place) * secondsPerWhole;
    }
    if (before === undefined || after.place - before.place < SAME_PLACE) return after.at;
    const share = (place - before.place) / (after.place - before.place);
    return before.at + share * (after.at - before.at);
  };
}

type BarPlace = MeterChange & { number: number };

// A new meter starts a new bar, even when the bar before is not full, as sheet music writes it.
function placeBars(meters: readonly MeterChange[], pickup: number, end: number): BarPlace[] {
  const bars: BarPlace[] = [];
  meters.forEach((meter, index) => {
    const segmentEnd = meters[index + 1]?.place ?? end;
    let { place } = meter;
    if (index === 0 && pickup > SAME_PLACE && pickup < meter.barLength) {
      bars.push({ ...meter, number: 0 });
      place = pickup;
    }
    while (place < segmentEnd - SAME_PLACE && bars.length < MOST_BARS) {
      bars.push({ ...meter, place, number: (bars.at(-1)?.number ?? 0) + 1 });
      place += meter.barLength;
    }
  });
  return bars;
}

/** The bars of one thread, from its `music.notePlayed` and `music.meterChanged` messages in the order they were sent. */
export function readBars(messages: readonly SentMessage[], start: BarStart): PlayedBar[] {
  const { points, meters } = readThread(messages, start.meter);
  const places = placeBars(meters, start.pickup, points.at(-1)?.place ?? 0);
  const timeOf = makeTimeFinder(points, start.secondsPerWhole);
  const starts = places.map(({ place }) => timeOf(place));
  return places.map(({ number, beats, barLength, place }, index) => {
    const at = starts[index] ?? 0;
    const end = starts[index + 1] ?? timeOf(place + barLength);
    return { number, at, beats, seconds: end - at };
  });
}

/** The same bars, with more of the first and last kind so they reach from the song's start to `endAt`. A thread that comes in late counts the bars it waits. */
export function fillBars(bars: readonly PlayedBar[], endAt: number): PlayedBar[] {
  const [first] = bars;
  const last = bars.at(-1);
  if (first === undefined || last === undefined) return [];
  if (first.seconds < SAME_TIME_SECONDS || last.seconds < SAME_TIME_SECONDS) return [...bars];
  const waited = Math.min(Math.floor(first.at / first.seconds + SAME_TIME_SECONDS), MOST_BARS);
  const before = Array.from({ length: waited }, (_bar, index) => ({
    ...first,
    number: index + 1,
    at: first.at - (waited - index) * first.seconds,
  }));
  const missing = Math.ceil((endAt - last.at) / last.seconds - 1 - SAME_TIME_SECONDS);
  const after = Array.from(
    { length: Math.min(Math.max(missing, 0), MOST_BARS) },
    (_bar, index) => ({
      ...last,
      number: last.number + waited + index + 1,
      at: last.at + (index + 1) * last.seconds,
    }),
  );
  return [...before, ...bars.map((bar) => ({ ...bar, number: bar.number + waited })), ...after];
}

/** Makes the `music.bars` service, which counts from the project's starting meter and tempo. */
export function makeBarsService(settings: MusicSettingsService): MusicBarsService {
  return {
    readBars(messages, { pickup, endAt }) {
      const { meter, tempo } = settings.startingMusic();
      const start: BarStart = {
        meter: {
          beats: meter.beatsPerBar,
          barLength: meter.beatsPerBar * fractionToNumber(meter.beatValue),
        },
        secondsPerWhole: secondsFor(WHOLE_NOTE, tempo),
        pickup: pickup === undefined ? 0 : fractionToNumber(pickup),
      };
      return fillBars(readBars(messages, start), endAt);
    },
  };
}
