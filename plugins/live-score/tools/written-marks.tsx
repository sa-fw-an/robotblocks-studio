import { useContext } from 'react';
import type { ReactNode } from 'react';
import { stepY } from '../staff-layout';
import { timeX } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote } from '../written-notes';
import { Rest } from './rest-figures';
import { TimelineContext } from './timeline-context';

const TIE_GAP = 6;
const TIE_CURVE = 6;
const TIE_FROM_HEAD = 3;
// A tuplet's bracket sits above the staff and its notes: clear of the stems when they point up,
// just over the heads when they point down.
const TOP_LINE = 38;
const TUPLET_ABOVE_STEMS = 9;
const TUPLET_ABOVE_HEADS = 4;
const TUPLET_HOOK = 4;
const TUPLET_NUMBER_GAP = 6;
const TUPLET_REACH = 5;

function Tie({ from, to, plan }: { from: PlannedNote; to: PlannedNote; plan: WrittenStaffPlan }) {
  const timeline = useContext(TimelineContext);
  // A tie curves away from the stems: under the heads when they point up.
  const away = (plan.stemUp.get(from) ?? true) ? 1 : -1;
  // Clear of the outer heads of both chords.
  const x1 = timeX(timeline, from.at) + (from.sounds[0]?.reach?.right ?? 0) + TIE_GAP;
  const x2 = timeX(timeline, to.at) + (to.sounds[0]?.reach?.left ?? 0) - TIE_GAP;
  return from.sounds
    .filter((sound) => sound.isTiedOn)
    .map((sound, index) => {
      const y = stepY(plan.range, sound.step) + away * TIE_FROM_HEAD;
      const middleX = (x1 + x2) / 2;
      return (
        <path
          key={index}
          className="live-score-tie"
          d={`M ${String(x1)} ${String(y)} Q ${String(middleX)} ${String(y + away * TIE_CURVE)} ${String(x2)} ${String(y)}`}
        />
      );
    });
}

function TupletBracket({ group, plan }: { group: PlannedNote[]; plan: WrittenStaffPlan }) {
  const timeline = useContext(TimelineContext);
  const first = group[0];
  const last = group.at(-1);
  const actual = first?.written.tuplet?.actual;
  if (first === undefined || last === undefined || actual === undefined) return null;
  const highest = Math.max(...group.flatMap((note) => note.sounds.map(({ step }) => step)));
  const isUp = plan.stemUp.get(first) ?? true;
  const above = isUp ? highest + TUPLET_ABOVE_STEMS : highest + TUPLET_ABOVE_HEADS;
  const y = stepY(plan.range, Math.max(TOP_LINE + 2, above));
  const [x1, x2] = [
    timeX(timeline, first.at) - TUPLET_REACH,
    timeX(timeline, last.at) + TUPLET_REACH,
  ];
  const middleX = (x1 + x2) / 2;
  const left = `M ${String(x1)} ${String(y + TUPLET_HOOK)} V ${String(y)} H ${String(middleX - TUPLET_NUMBER_GAP)}`;
  const right = `M ${String(middleX + TUPLET_NUMBER_GAP)} ${String(y)} H ${String(x2)} V ${String(y + TUPLET_HOOK)}`;
  return (
    <g className="live-score-tuplet">
      <path d={`${left} ${right}`} />
      <text x={middleX} y={y} dominantBaseline="central">
        {actual}
      </text>
    </g>
  );
}

/** A written staff's rests, ties and tuplet brackets. */
export function WrittenMarks({ plan }: { plan: WrittenStaffPlan }): ReactNode {
  return (
    <>
      {plan.notes.map((note, index) =>
        note.sounds.length === 0 ? <Rest key={index} note={note} plan={plan} /> : null,
      )}
      {plan.ties.map(([from, to], index) => (
        <Tie key={`tie-${String(index)}`} from={from} to={to} plan={plan} />
      ))}
      {plan.tuplets.map((group, index) => (
        <TupletBracket key={`tuplet-${String(index)}`} group={group} plan={plan} />
      ))}
    </>
  );
}
