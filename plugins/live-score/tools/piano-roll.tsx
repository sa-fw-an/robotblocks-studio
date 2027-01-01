import { useContext } from 'react';
import type { BarLine } from '../bars';
import { pitchLabel } from '../note-labels';
import type { Labels } from '../note-labels';
import { isBlackKey, keyName, keyY, rollHeight, rollKeys, ROW_PIXELS } from '../piano-roll-plan';
import type { PianoRollPlan, RollBar } from '../piano-roll-plan';
import { timeX } from '../timeline';
import { StaffBars } from './staff-frame';
import { TimelineContext } from './timeline-context';

// A bar is a little shorter than its row, so two keys' bars never touch.
const BAR_GAP = 2;
const SHORTEST_BAR = 2;
// The end of a bar can be dragged to change the note's length; this is how wide a grip it gives.
const END_HANDLE_WIDTH = 6;

// A pitch between two keys says in its tooltip how far it is from the nearest one.
function barTitle(bar: RollBar, words: (key: string) => string): string {
  if (bar.centsFromKey === 0) return bar.text;
  const cents = `${bar.centsFromKey > 0 ? '+' : ''}${String(bar.centsFromKey)}`;
  const offKey = words('centsFromKey')
    .replace('{cents}', cents)
    .replace('{key}', keyName(bar.nearestKey));
  return `${bar.text}, ${offKey}`;
}

type Box = { x: number; y: number; width: number; height: number };

function BarShapes({ box }: { box: Box }) {
  return (
    <>
      <rect className="live-score-roll-bar" {...box} rx={BAR_GAP} />
      <rect
        className="live-score-roll-end"
        data-edit="length"
        x={box.x + box.width - END_HANDLE_WIDTH / 2}
        y={box.y}
        width={END_HANDLE_WIDTH}
        height={box.height}
      />
    </>
  );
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
  const timeline = useContext(TimelineContext);
  const { start, length } = bar.note;
  const x = timeX(timeline, start);
  const end = start + length;
  const height = ROW_PIXELS - BAR_GAP;
  const width = Math.max(SHORTEST_BAR, timeX(timeline, end) - x);
  // A held bar reaches back over the rounded end of the bar before, so the two read as one sound.
  const reach = bar.isHeld ? BAR_GAP : 0;
  const y = keyY(roll, bar.semitones) - height / 2;
  const box = { x: x - reach, y, width: width + reach, height };
  return (
    <g
      role="button"
      className="live-score-note"
      data-block={bar.block}
      data-note={bar.note.block}
      data-edit="roll-pitch"
      data-key={bar.nearestKey}
      data-x={x}
      data-start={start}
      data-end={end}
      aria-label={pitchLabel(labels, bar.text, bar.note)}
    >
      <title>{barTitle(bar, labels.words)}</title>
      <BarShapes box={box} />
    </g>
  );
}

type PianoRollProps = {
  thread: number;
  roll: PianoRollPlan;
  barLines: BarLine[];
  width: number;
  labels: Labels;
};

/** A thread's pitches as a piano roll: one row per key, each note a bar as long as its sound. It carries its thread and top key, so a click on an empty spot can add a note there. */
export function PianoRoll({ thread, roll, barLines, width, labels }: PianoRollProps) {
  const timeline = useContext(TimelineContext);
  const height = rollHeight(roll);
  return (
    <svg
      className="live-score-staff live-score-roll"
      width={width}
      height={height}
      data-roll-thread={thread}
      data-roll-top={roll.top}
    >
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
      {/* No signs are written here, so a bar line stands right where its bar starts. */}
      <StaffBars
        barLines={barLines}
        lineX={({ at }) => timeX(timeline, at)}
        top={0}
        bottom={height}
        labels={labels}
      />
      {roll.bars.map((bar, index) => (
        <RollBarShape key={index} roll={roll} bar={bar} labels={labels} />
      ))}
    </svg>
  );
}
