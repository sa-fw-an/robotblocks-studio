import { memo, useContext } from 'react';
import type { ReactNode } from 'react';
import { FLAG_LENGTH } from '../bar-room';
import { isSameData } from '../same-data';
import { beamCount, beamedStems, hasStem, plainStem } from '../stem-lines';
import type { StemLine } from '../stem-lines';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote } from '../written-notes';
import { TimelineContext } from './timeline-context';

const FLAG_GAP = 5;
const BEAM_THICKNESS = 3;
const BEAM_GAP = 5;
// A beam only one note has, like a sixteenth beside eighths, is a short stub.
const STUB_LENGTH = 6;

function Stem({ stem }: { stem: StemLine }) {
  return <line x1={stem.x} x2={stem.x} y1={stem.fromY} y2={stem.tipY} />;
}

function Flags({ stem, count, isUp }: { stem: StemLine; count: number; isUp: boolean }) {
  const direction = isUp ? 1 : -1;
  return [...Array(count).keys()].map((flag) => {
    const flagY = stem.tipY + direction * flag * FLAG_GAP;
    return (
      <line
        key={flag}
        x1={stem.x}
        y1={flagY}
        x2={stem.x + FLAG_LENGTH}
        y2={flagY + direction * FLAG_LENGTH}
      />
    );
  });
}

type Segment = { from: StemLine; to: StemLine; level: number };

// The first beam joins every stem; a deeper one joins neighbours that both have it, or is a stub.
function beamSegments(group: readonly PlannedNote[], stems: readonly StemLine[]): Segment[] {
  const segments: Segment[] = [];
  const deepest = Math.max(...group.map(beamCount));
  for (let level = 1; level <= deepest; level += 1) {
    group.forEach((note, index) => {
      const stem = stems[index];
      if (stem === undefined || beamCount(note) < level) return;
      const next = stems[index + 1];
      const nextNote = group[index + 1];
      if (next !== undefined && nextNote !== undefined && beamCount(nextNote) >= level) {
        segments.push({ from: stem, to: next, level });
        return;
      }
      const before = group[index - 1];
      if (before !== undefined && beamCount(before) >= level) return;
      const side = next === undefined ? -STUB_LENGTH : STUB_LENGTH;
      segments.push({ from: stem, to: { ...stem, x: stem.x + side, tipY: stem.tipY }, level });
    });
  }
  return segments;
}

function Beam({ segment, isUp }: { segment: Segment; isUp: boolean }) {
  const { from, to, level } = segment;
  // Beams stack from the tip towards the heads.
  const inward = isUp ? 1 : -1;
  const offset = inward * (level - 1) * BEAM_GAP;
  const thick = inward * BEAM_THICKNESS;
  const corners = [
    [from.x, from.tipY + offset],
    [to.x, to.tipY + offset],
    [to.x, to.tipY + offset + thick],
    [from.x, from.tipY + offset + thick],
  ];
  return (
    <polygon
      className="live-score-beam"
      points={corners.map((corner) => corner.join(',')).join(' ')}
    />
  );
}

type LoneStemProps = { stem: StemLine; count: number; isUp: boolean };

// Like a head, a stem or beam is drawn again only when it differs from the draw before.
const LoneStem = memo(function LoneStem(props: LoneStemProps) {
  return (
    <g>
      <Stem stem={props.stem} />
      <Flags {...props} />
    </g>
  );
}, isSameData);

type BeamedGroupProps = { stems: StemLine[]; segments: Segment[]; isUp: boolean };

const BeamedGroup = memo(function BeamedGroup({ stems, segments, isUp }: BeamedGroupProps) {
  return (
    <>
      {stems.map((stem, index) => (
        <Stem key={index} stem={stem} />
      ))}
      {segments.map((segment, index) => (
        <Beam key={`beam-${String(index)}`} segment={segment} isUp={isUp} />
      ))}
    </>
  );
}, isSameData);

/** The stems of a written staff: beamed groups under one beam, other notes with their flags. */
export function WrittenStems({ plan }: { plan: WrittenStaffPlan }): ReactNode {
  const timeline = useContext(TimelineContext);
  const beamed = new Set(plan.beams.flat());
  const alone = plan.notes.filter((note) => hasStem(note) && !beamed.has(note));
  return (
    <g className="live-score-stem">
      {alone.map((note, index) => {
        const isUp = plan.stemUp.get(note) ?? true;
        const stem = plainStem(note, isUp, plan.range, timeline);
        return <LoneStem key={index} stem={stem} count={beamCount(note)} isUp={isUp} />;
      })}
      {plan.beams.map((group, index) => {
        const first = group[0];
        const isUp = first === undefined || (plan.stemUp.get(first) ?? true);
        const stems = beamedStems(group, isUp, plan.range, timeline);
        const segments = beamSegments(group, stems);
        return (
          <BeamedGroup
            key={`group-${String(index)}`}
            stems={stems}
            segments={segments}
            isUp={isUp}
          />
        );
      })}
    </g>
  );
}
