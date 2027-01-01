import { useContext } from 'react';
import type { ReactNode } from 'react';
import type { ScoreKey, ScoreMeter } from '../../score/services';
import type { BarLine } from '../bars';
import { signRoom } from '../chord-places';
import { BEFORE_NOTE, midBarRoom, SIGN_WIDTH, TIME_GAP, TIME_WIDTH } from '../change-room';
import { keyChangeSigns } from '../key-signature-signs';
import type { KeySign } from '../key-signature-signs';
import { staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { TIME_NUMBER_FONT_SIZE, timeNumberFeet } from '../staff-symbols';
import { SIGNATURES_X, timeX } from '../timeline';
import type { Timeline } from '../timeline';
import type { PlannedNote } from '../written-notes';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { AccidentalSign } from './accidental-sign';
import { barLineX } from './staff-frame';
import { TimelineContext } from './timeline-context';

// A tempo mark sits above the staff, higher than the bar numbers.
const TEMPO_ABOVE = 16;

/** What a staff's signatures need: its clef and steps, and how a tempo reads, like "♩ = 90"; no tempo when another staff of the thread shows it. */
type SignatureProps = {
  clef: Clef;
  range: StaffRange;
  tempoWords?: (tempo: number) => string;
};

// A grand staff writes its key on both staves, one above the other.
function keySignsByStaff(from: ScoreKey, to: ScoreKey | undefined, clef: Clef): KeySign[][] {
  if (to === undefined) return [];
  const clefs: Clef[] = clef === 'grand' ? ['treble', 'bass'] : [clef];
  return clefs.map((staffClef) => keyChangeSigns(from, to, staffClef));
}

function KeySigns({ signs, x, range }: { signs: KeySign[]; x: number; range: StaffRange }) {
  return signs.map((sign, index) => (
    <AccidentalSign
      key={index}
      alter={sign.alter}
      x={x + index * SIGN_WIDTH}
      y={stepY(range, sign.step)}
    />
  ));
}

// Each number stands on its line, so it fills the two spaces above it in any font.
function TimeSignature({
  meter,
  x,
  props,
}: {
  meter: ScoreMeter;
  x: number;
  props: SignatureProps;
}) {
  const { clef, range } = props;
  const { top, bottom } = meter;
  const numbers = [String(top), String(bottom)];
  return timeNumberFeet(clef, range).flatMap((feet) =>
    [feet.top, feet.bottom].map((foot, index) => (
      <text
        key={`${String(foot)}-${String(index)}`}
        className="live-score-time"
        x={x}
        y={foot}
        fontSize={TIME_NUMBER_FONT_SIZE}
      >
        {numbers[index]}
      </text>
    )),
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
        <TimeSignature meter={change.meter} x={meterX + TIME_WIDTH / 2} props={props} />
      )}
      {change.tempo !== undefined && <TempoMark tempo={change.tempo} x={change.x} props={props} />}
    </g>
  );
}

/** A key signature written on a staff: the key, and the x along the timeline where its signs start. */
export type KeyPlace = { key: ScoreKey; x: number };

type StaffSignaturesProps = { plan: WrittenStaffPlan; barLines: BarLine[]; props: SignatureProps };

// A change at a bar's start comes just after its bar line, which leaves room for it.
function barChangeX(timeline: Timeline, barLines: readonly BarLine[], note: PlannedNote): number {
  const line = barLines.find((each) => each.bar === note.bar);
  return barLineX(timeline, note.at, line?.room ?? 0) + SIGN_WIDTH / 2;
}

// The staff's start, then each change where it happens, at the x its signatures start.
function signatureChanges(
  plan: WrittenStaffPlan,
  barLines: BarLine[],
  timeline: Timeline,
): ChangeProps[] {
  const { key, meter, tempo } = plan.start;
  const startKey = plan.kind === 'pitch' ? key : { ...key, fifths: 0 };
  const start = { key: startKey, fromKey: { ...key, fifths: 0 }, meter, tempo, x: SIGNATURES_X };
  const changes = plan.notes.flatMap((note, index) => {
    const change = note.written.change;
    if (change === undefined) return [];
    const fromKey = plan.notes[index - 1]?.key ?? key;
    const isPitch = plan.kind === 'pitch';
    const midBar = midBarRoom(plan.notes, index, isPitch) || BEFORE_NOTE + signRoom(note.sounds);
    const x =
      note.place.top === 0
        ? barChangeX(timeline, barLines, note)
        : timeX(timeline, note.at) - midBar;
    const drumKey = isPitch ? change.key : undefined;
    return [{ ...change, key: drumKey, fromKey, x }];
  });
  return [start, ...changes];
}

/** Where a staff's key signatures are written along the timeline: each key and the x it starts at, in order. */
export function keyPlaces(
  plan: WrittenStaffPlan,
  barLines: BarLine[],
  timeline: Timeline,
): KeyPlace[] {
  return signatureChanges(plan, barLines, timeline).flatMap(({ key, x }) =>
    key === undefined ? [] : [{ key, x }],
  );
}

/** What a written staff starts with, after its clef: the key and time signatures and the tempo, then each change where it happens. */
export function StaffSignatures({ plan, barLines, props }: StaffSignaturesProps): ReactNode {
  const timeline = useContext(TimelineContext);
  return signatureChanges(plan, barLines, timeline).map((change, index) => (
    <Signatures key={index} change={change} props={props} />
  ));
}
