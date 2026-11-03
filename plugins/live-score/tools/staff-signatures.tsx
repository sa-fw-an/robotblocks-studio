import type { ReactNode } from 'react';
import type { ScoreKey, ScoreMeter } from '../../score/services';
import { ACCIDENTAL_SIGNS } from '../accidentals';
import type { BarLine } from '../bars';
import { SIGN_WIDTH, TIME_GAP, TIME_WIDTH } from '../change-room';
import { keyChangeSigns } from '../key-signature-signs';
import type { KeySign } from '../key-signature-signs';
import { staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { SIGNATURES_X, timeX } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { barLineX } from './staff-frame';

// A time signature's numbers each fill two spaces: the top one centred on the fourth line, the bottom on the second.
const TOP_NUMBER_ABOVE_MIDDLE = 2;
const BASS_MIDDLE = 22;
const TREBLE_MIDDLE = 34;
// A tempo mark sits above the staff, higher than the bar numbers.
const TEMPO_ABOVE = 16;
// A change in the middle of a bar ends just before its note's accidental.
const BEFORE_NOTE = 14;

/** What a staff's signatures need: its clef and steps, and how a tempo reads, like "♩ = 90"; no tempo when another staff of the thread shows it. */
type SignatureProps = { clef: Clef; range: StaffRange; tempoWords?: (tempo: number) => string };

function middles(clef: Clef): number[] {
  if (clef === 'bass') return [BASS_MIDDLE];
  return clef === 'grand' ? [TREBLE_MIDDLE, BASS_MIDDLE] : [TREBLE_MIDDLE];
}

// A grand staff writes its key on both staves, one above the other.
function keySignsByStaff(from: ScoreKey, to: ScoreKey | undefined, clef: Clef): KeySign[][] {
  if (to === undefined) return [];
  const clefs: Clef[] = clef === 'grand' ? ['treble', 'bass'] : [clef];
  return clefs.map((staffClef) => keyChangeSigns(from, to, staffClef));
}

function KeySigns({ signs, x, range }: { signs: KeySign[]; x: number; range: StaffRange }) {
  return signs.map((sign, index) => (
    <text
      key={index}
      className="live-score-sign"
      x={x + index * SIGN_WIDTH}
      y={stepY(range, sign.step)}
      dominantBaseline="central"
    >
      {ACCIDENTAL_SIGNS[sign.alter]}
    </text>
  ));
}

function TimeSignature({
  meter,
  x,
  clef,
  range,
}: {
  meter: ScoreMeter;
  x: number;
  clef: Clef;
  range: StaffRange;
}) {
  const numbers = [String(meter.beatsPerBar), String(meter.beatValue.bottom)];
  return middles(clef).flatMap((middle) =>
    numbers.map((number, index) => {
      const step = middle + (index === 0 ? TOP_NUMBER_ABOVE_MIDDLE : -TOP_NUMBER_ABOVE_MIDDLE);
      return (
        <text
          key={`${String(middle)}-${String(index)}`}
          className="live-score-time"
          x={x}
          y={stepY(range, step)}
          dominantBaseline="central"
        >
          {number}
        </text>
      );
    }),
  );
}

function TempoMark({ tempo, x, props }: { tempo: number; x: number; props: SignatureProps }) {
  if (props.tempoWords === undefined) return null;
  const top = stepY(props.range, Math.max(...staffLines(props.clef)));
  return (
    <text className="live-score-tempo" x={x} y={top - TEMPO_ABOVE}>
      {props.tempoWords(tempo)}
    </text>
  );
}

type ChangeProps = {
  key?: ScoreKey;
  fromKey: ScoreKey;
  meter?: ScoreMeter;
  tempo?: number;
  x: number;
};

// Key, then time signature, as sheet music writes them, then the tempo above.
function Signatures({ change, props }: { change: ChangeProps; props: SignatureProps }) {
  const { clef, range } = props;
  const staves = keySignsByStaff(change.fromKey, change.key, clef);
  const signCount = Math.max(0, ...staves.map((signs) => signs.length));
  const meterX = change.x + signCount * SIGN_WIDTH + (signCount > 0 ? TIME_GAP : 0);
  return (
    <g>
      {staves.map((signs, index) => (
        <KeySigns key={index} signs={signs} x={change.x} range={range} />
      ))}
      {change.meter !== undefined && (
        <TimeSignature meter={change.meter} x={meterX + TIME_WIDTH / 2} clef={clef} range={range} />
      )}
      {change.tempo !== undefined && <TempoMark tempo={change.tempo} x={change.x} props={props} />}
    </g>
  );
}

type StaffSignaturesProps = { plan: WrittenStaffPlan; barLines: BarLine[]; props: SignatureProps };

// A change at a bar's start comes just after its bar line, which leaves room for it.
function barChangeX(barLines: readonly BarLine[], bar: number, at: number): number {
  const line = barLines.find((each) => each.bar === bar);
  return barLineX(at, line?.room ?? 0) + SIGN_WIDTH / 2;
}

/** What a written staff starts with, after its clef: the key and time signatures and the tempo, then each change where it happens. */
export function StaffSignatures({ plan, barLines, props }: StaffSignaturesProps): ReactNode {
  const { key, meter, tempo } = plan.start;
  const startKey = plan.kind === 'pitch' ? key : { ...key, fifths: 0 };
  const start = { key: startKey, fromKey: { ...key, fifths: 0 }, meter, tempo, x: SIGNATURES_X };
  const changes = plan.notes.flatMap((note, index) => {
    const change = note.written.change;
    if (change === undefined) return [];
    const fromKey = plan.notes[index - 1]?.key ?? key;
    const isBarStart = note.place.top === 0;
    const staves = keySignsByStaff(fromKey, change.key, props.clef);
    const signCount = Math.max(0, ...staves.map((signs) => signs.length));
    const x = isBarStart
      ? barChangeX(barLines, note.bar, note.at)
      : timeX(note.at) - BEFORE_NOTE - signCount * SIGN_WIDTH;
    const drumKey = plan.kind === 'pitch' ? change.key : undefined;
    return [{ ...change, key: drumKey, fromKey, x }];
  });
  return [start, ...changes].map((change, index) => (
    <Signatures key={index} change={change} props={props} />
  ));
}
