import type { NoteMeasure, SoundMeasure } from './measure.ts';

/** One program's measures: v3's, ours, and ours with the limiter bypassed when that was run. */
export type CaseResult = {
  name: string;
  v3: SoundMeasure;
  ours: SoundMeasure;
  oursNoLimiter?: SoundMeasure;
};

// A note in our recording matches a v3 note when it starts within this of it, once both are lined up.
const MATCH_MS = 60;
const CENTS_PER_OCTAVE = 1200;

type NotePair = { v3: NoteMeasure; ours: NoteMeasure };

// Both recordings are lined up on their first note, since each app starts after its own delay.
function pairNotes(v3: NoteMeasure[], ours: NoteMeasure[]): NotePair[] {
  const v3First = v3[0]?.startMs ?? 0;
  const oursFirst = ours[0]?.startMs ?? 0;
  return v3.flatMap((v3Note) => {
    const match = ours.find(
      (ourNote) => Math.abs(ourNote.startMs - oursFirst - (v3Note.startMs - v3First)) < MATCH_MS,
    );
    return match === undefined ? [] : [{ v3: v3Note, ours: match }];
  });
}

function mean(values: number[]): number {
  return values.length === 0 ? NaN : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function fixed(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '–';
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}`;
}

function startOffsets(pairs: NotePair[]): number[] {
  const [first] = pairs;
  if (first === undefined) return [];
  return pairs.map(
    (pair) => pair.ours.startMs - first.ours.startMs - (pair.v3.startMs - first.v3.startMs),
  );
}

function cents(pair: NotePair): number {
  return CENTS_PER_OCTAVE * Math.log2(pair.ours.hz / pair.v3.hz);
}

const SUMMARY_HEADER = [
  '| Program | Notes v3/ours/matched | v3 note RMS dB | Δ note RMS | Δ note peak | Δ overall RMS | Δ overall peak | Limiter cost dB | Max \\|Δ start\\| ms | Δ attack ms | Δ length ms | v3 release ms | Δ release ms | Off-pitch notes |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
].join('\n');

/** One summary row: ours minus v3 for each measure, averaged over the matched notes. */
function summaryRow({ name, v3, ours, oursNoLimiter }: CaseResult): string {
  const pairs = pairNotes(v3.notes, ours.notes);
  const difference = (read: (note: NoteMeasure) => number) =>
    mean(pairs.map((pair) => read(pair.ours) - read(pair.v3)));
  const offsets = startOffsets(pairs).map(Math.abs);
  const limiterCost =
    oursNoLimiter === undefined ? NaN : ours.rmsDecibels - oursNoLimiter.rmsDecibels;
  const offPitch = pairs.filter((pair) => Math.abs(cents(pair)) > 50).length;
  return `| ${[
    name,
    `${String(v3.notes.length)}/${String(ours.notes.length)}/${String(pairs.length)}`,
    mean(pairs.map((pair) => pair.v3.rmsDecibels)).toFixed(1),
    fixed(difference((note) => note.rmsDecibels)),
    fixed(difference((note) => note.peakDecibels)),
    fixed(ours.rmsDecibels - v3.rmsDecibels),
    fixed(ours.peakDecibels - v3.peakDecibels),
    fixed(limiterCost),
    offsets.length === 0 ? '–' : Math.max(...offsets).toFixed(0),
    fixed(
      difference((note) => note.attackMs),
      0,
    ),
    fixed(
      difference((note) => note.lengthMs),
      0,
    ),
    v3.releaseMs.toFixed(0),
    fixed(ours.releaseMs - v3.releaseMs, 0),
    String(offPitch),
  ].join(' | ')} |`;
}

/** Every matched note of one program, side by side. */
function noteTable({ name, v3, ours }: CaseResult): string {
  const pairs = pairNotes(v3.notes, ours.notes);
  const offsets = startOffsets(pairs);
  const rows = pairs.map(
    (pair, index) =>
      `| ${[
        String(index + 1),
        pair.v3.hz.toFixed(1),
        fixed(cents(pair), 0),
        fixed(offsets[index] ?? NaN, 0),
        `${pair.v3.lengthMs.toFixed(0)} / ${pair.ours.lengthMs.toFixed(0)}`,
        `${pair.v3.rmsDecibels.toFixed(1)} / ${pair.ours.rmsDecibels.toFixed(1)}`,
        `${pair.v3.peakDecibels.toFixed(1)} / ${pair.ours.peakDecibels.toFixed(1)}`,
        `${pair.v3.attackMs.toFixed(0)} / ${pair.ours.attackMs.toFixed(0)}`,
      ].join(' | ')} |`,
  );
  return [
    `### ${name}`,
    '',
    '| Note | v3 Hz | Δ cents | Δ start ms | Length ms v3 / ours | RMS dB v3 / ours | Peak dB v3 / ours | Attack ms v3 / ours |',
    '|---|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
}

/** The whole report: one summary line per program, then each program's notes. */
export function writeReport(results: CaseResult[]): string {
  return [
    '# Our sound compared with v3',
    '',
    'Each Δ is ours minus v3. Loudness in dB, times in ms. Notes are lined up on the first note.',
    '"Limiter cost" is our overall level with the limiter less our level with it passing sound unchanged.',
    '',
    SUMMARY_HEADER,
    ...results.map(summaryRow),
    '',
    '## Each note',
    '',
    ...results.map((result) => `${noteTable(result)}\n`),
  ].join('\n');
}
