import type { BarLine } from '../bars';
import { pitchLabel } from '../note-labels';
import type { Labels } from '../note-labels';
import { isBlackKey, keyName, keyY, rollHeight, rollKeys, ROW_PIXELS } from '../piano-roll-plan';
import type { PianoRollPlan, RollBar } from '../piano-roll-plan';
import { timeX } from '../timeline';
import { StaffBars } from './staff-frame';

// A bar is a little shorter than its row, so two keys' bars never touch.
const BAR_GAP = 2;
const SHORTEST_BAR = 2;

// A pitch between two keys says in its tooltip how far it is from the nearest one (11 §6.4).
function barTitle(bar: RollBar, words: (key: string) => string): string {
  if (bar.centsFromKey === 0) return bar.text;
  const cents = `${bar.centsFromKey > 0 ? '+' : ''}${String(bar.centsFromKey)}`;
  const offKey = words('centsFromKey')
    .replace('{cents}', cents)
    .replace('{key}', keyName(bar.nearestKey));
  return `${bar.text}, ${offKey}`;
}

function RollBarShape({
  roll,
  bar,
  labels,
}: {
  roll: PianoRollPlan;
  bar: RollBar;
  labels: Labels;
}) {
  const { start, length } = bar.note;
  const height = ROW_PIXELS - BAR_GAP;
  return (
    <g
      role="button"
      className="live-score-note"
      data-block={bar.block}
      data-edit="roll-pitch"
      data-x={timeX(start)}
      aria-label={pitchLabel(labels, bar.text, bar.note)}
    >
      <title>{barTitle(bar, labels.words)}</title>
      <rect
        className="live-score-roll-bar"
        x={timeX(start)}
        y={keyY(roll, bar.semitones) - height / 2}
        width={Math.max(SHORTEST_BAR, timeX(start + length) - timeX(start))}
        height={height}
        rx={BAR_GAP}
      />
    </g>
  );
}

type PianoRollProps = {
  roll: PianoRollPlan;
  barLines: BarLine[];
  width: number;
  labels: Labels;
};

/** A thread's pitches as a piano roll: one row per key, each note a bar as long as its sound. */
export function PianoRoll({ roll, barLines, width, labels }: PianoRollProps) {
  const height = rollHeight(roll);
  return (
    <svg className="live-score-staff" width={width} height={height}>
      {rollKeys(roll)
        .filter(isBlackKey)
        .map((key) => (
          <rect
            key={key}
            className="live-score-roll-black"
            x={0}
            y={keyY(roll, key) - ROW_PIXELS / 2}
            width={width}
            height={ROW_PIXELS}
          />
        ))}
      <StaffBars barLines={barLines} top={0} bottom={height} />
      {roll.bars.map((bar, index) => (
        <RollBarShape key={index} roll={roll} bar={bar} labels={labels} />
      ))}
    </svg>
  );
}
