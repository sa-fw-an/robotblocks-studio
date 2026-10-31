import type { ReactNode } from 'react';
import type { BarLine } from '../bars';
import { flagCount, hasStem, isHollow } from '../note-heads';
import type { PitchStaffPlan, PlannedChord, PlannedPitch } from '../pitch-staff-plan';
import { ledgerSteps, staffHeight, staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { timeX } from '../timeline';
import { StaffBars } from './staff-bars';

const HEAD_RADIUS_X = 4.5;
const HEAD_RADIUS_Y = 3.5;
const STEM_STEPS = 7;
const LEDGER_HALF_WIDTH = 7;
const ACCIDENTAL_GAP = 11;
const DOT_GAP = 4;
const DOT_RADIUS = 1.2;
const FLAG_GAP = 5;
const FLAG_LENGTH = 7;
// The accidental each count of sharps or flats is written with.
const ACCIDENTAL_SIGNS: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 1: '♯', 2: '𝄪' };

type ChordProps = { chord: PlannedChord; range: StaffRange; clef: Clef };

function PitchHead({ chord, range, clef, pitch }: ChordProps & { pitch: PlannedPitch }) {
  const x = timeX(chord.note.start);
  const y = stepY(range, pitch.step);
  const dots = [...Array(chord.head.dots).keys()].map((index) => index + 1);
  return (
    <g role="button" className="live-score-note" data-block={pitch.block}>
      <title>{pitch.text}</title>
      {ledgerSteps(pitch.step, clef).map((ledger) => (
        <line
          key={ledger}
          className="live-score-line"
          x1={x - LEDGER_HALF_WIDTH}
          x2={x + LEDGER_HALF_WIDTH}
          y1={stepY(range, ledger)}
          y2={stepY(range, ledger)}
        />
      ))}
      <text className="live-score-sign" x={x - ACCIDENTAL_GAP} y={y} dominantBaseline="central">
        {ACCIDENTAL_SIGNS[pitch.pitch.alter] ?? ''}
      </text>
      <ellipse
        className={isHollow(chord.head) ? 'live-score-head is-hollow' : 'live-score-head'}
        cx={x}
        cy={y}
        rx={HEAD_RADIUS_X}
        ry={HEAD_RADIUS_Y}
      />
      {dots.map((dot) => (
        <circle
          key={dot}
          className="live-score-head"
          cx={x + HEAD_RADIUS_X + dot * DOT_GAP}
          cy={y}
          r={DOT_RADIUS}
        />
      ))}
    </g>
  );
}

// One stem for the whole chord, from its far head to past its near one, with the note's flags at its tip.
function Stem({ chord, range }: { chord: PlannedChord; range: StaffRange }) {
  if (!hasStem(chord.head)) return null;
  const steps = chord.pitches.map(({ step }) => step);
  const direction = chord.isStemUp ? 1 : -1;
  const x = timeX(chord.note.start) + direction * HEAD_RADIUS_X;
  const farStep = chord.isStemUp ? Math.min(...steps) : Math.max(...steps);
  const nearStep = chord.isStemUp ? Math.max(...steps) : Math.min(...steps);
  const tipY = stepY(range, nearStep + direction * STEM_STEPS);
  const flags = [...Array(flagCount(chord.head)).keys()];
  return (
    <g className="live-score-stem">
      <line x1={x} x2={x} y1={stepY(range, farStep)} y2={tipY} />
      {flags.map((flag) => {
        const flagY = tipY + direction * flag * FLAG_GAP;
        return (
          <line
            key={flag}
            x1={x}
            y1={flagY}
            x2={x + FLAG_LENGTH}
            y2={flagY + direction * FLAG_LENGTH}
          />
        );
      })}
    </g>
  );
}

// A faint line after each head shows how long the note sounds.
function Tails({ chord, range }: { chord: PlannedChord; range: StaffRange }) {
  const { start, length } = chord.note;
  return chord.pitches.map(({ step }, index) => (
    <line
      key={index}
      className="live-score-tail"
      x1={timeX(start) + HEAD_RADIUS_X}
      x2={timeX(start + length)}
      y1={stepY(range, step)}
      y2={stepY(range, step)}
    />
  ));
}

/** A thread's pitch staff, drawn by run time: its lines, bar lines and notes. */
export function PitchStaff(props: { plan: PitchStaffPlan; barLines: BarLine[]; width: number }) {
  const { plan, barLines, width } = props;
  const { range, clef } = plan;
  const lines = staffLines(clef);
  const lineYs = lines.map((line) => stepY(range, line));
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(range)}>
      {lineYs.map((y) => (
        <line key={y} className="live-score-line" x1={0} x2={width} y1={y} y2={y} />
      ))}
      <StaffBars barLines={barLines} top={Math.min(...lineYs)} bottom={Math.max(...lineYs)} />
      {plan.chords.map((chord, index): ReactNode => (
        <g key={index}>
          <Tails chord={chord} range={range} />
          <Stem chord={chord} range={range} />
          {chord.pitches.map((pitch, place) => (
            <PitchHead key={place} chord={chord} range={range} clef={clef} pitch={pitch} />
          ))}
        </g>
      ))}
    </svg>
  );
}
