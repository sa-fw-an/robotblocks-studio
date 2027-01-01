import { memo, useContext } from 'react';
import type { ScoreDrum } from '../../score/services';
import { DOT_GAP } from '../bar-room';
import { HEAD_RADIUS_X, HEAD_RADIUS_Y, SIGN_X } from '../chord-places';
import { writtenLabel, writtenPitchName } from '../note-labels';
import type { Labels } from '../note-labels';
import { isSameData } from '../same-data';
import { stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { dotStep } from '../staff-symbols';
import { timeX } from '../timeline';
import type { Timeline } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote, PlannedSound } from '../written-notes';
import { AccidentalSign } from './accidental-sign';
import { LedgerLines, NoteTail } from './staff-frame';
import { TimelineContext } from './timeline-context';

const DRUM_HEAD_SIZE = 4;
const DOT_RADIUS = 1.2;
// Whole and half notes have hollow heads.
const LONGEST_FILLED_BOTTOM = 4;

// The corners of a diamond head and of a triangle head, pointing up, around (0, 0).
const DRUM_HEAD_CORNERS: Partial<Record<ScoreDrum['head'], number[][]>> = {
  diamond: [
    [0, -DRUM_HEAD_SIZE],
    [DRUM_HEAD_SIZE, 0],
    [0, DRUM_HEAD_SIZE],
    [-DRUM_HEAD_SIZE, 0],
  ],
  triangle: [
    [0, -DRUM_HEAD_SIZE],
    [DRUM_HEAD_SIZE, DRUM_HEAD_SIZE],
    [-DRUM_HEAD_SIZE, DRUM_HEAD_SIZE],
  ],
};

// A drum head by the standard drum key: × for cymbals and the hi-hat, a diamond, a triangle, or round.
function DrumHead({ head, x, y }: { head: ScoreDrum['head']; x: number; y: number }) {
  const size = DRUM_HEAD_SIZE;
  if (head === 'x') {
    return (
      <g className="live-score-cross">
        <line x1={x - size} y1={y - size} x2={x + size} y2={y + size} />
        <line x1={x - size} y1={y + size} x2={x + size} y2={y - size} />
      </g>
    );
  }
  const corners = DRUM_HEAD_CORNERS[head];
  if (corners === undefined) return <circle className="live-score-head" cx={x} cy={y} r={size} />;
  const points = corners.map(([dx = 0, dy = 0]) => `${String(x + dx)},${String(y + dy)}`);
  return <polygon className="live-score-head" points={points.join(' ')} />;
}

type SoundProps = {
  timeline: Timeline;
  note: PlannedNote;
  sound: PlannedSound;
  range: StaffRange;
  clef: Clef;
  labels: Labels;
  // Only in Condensed, where the heads of a staff come from several threads.
  thread?: number;
};

// A percussion line has one line, so its sounds can't be dragged to another drum.
function editOf(sound: PlannedSound): string | undefined {
  if (sound.pitch !== undefined) return 'pitch';
  return sound.drum?.staff === 'kit' ? 'drum' : undefined;
}

/** Everything one sound's head shows, and nothing more, so it is quick to compare with the draw before. */
export function drawnHead({ timeline, note, sound, range, clef, labels, thread }: SoundProps) {
  const name = sound.pitch === undefined ? (sound.drum?.name ?? '') : writtenPitchName(sound.pitch);
  return {
    thread,
    range,
    clef,
    start: note.at,
    x: timeX(timeline, note.at),
    endX: timeX(timeline, note.at + note.seconds),
    noteBlock: note.written.source?.block,
    isHollow: note.written.value.bottom < LONGEST_FILLED_BOTTOM,
    dots: note.written.dots,
    step: sound.step,
    headX: sound.headX ?? 0,
    sign: sound.sign,
    signX: sound.signX ?? SIGN_X,
    dotX: sound.dotX ?? 0,
    dotStep: sound.dotStep ?? dotStep(sound.step),
    block: sound.block,
    edit: editOf(sound),
    drumHead: sound.drum?.head,
    name,
    label: writtenLabel(labels, name, note),
  };
}

type DrawnHead = ReturnType<typeof drawnHead>;

function OvalHead({ head, x, y }: { head: DrawnHead; x: number; y: number }) {
  const dots = [...Array(head.dots).keys()].map((index) => index + 1);
  return (
    <>
      <ellipse
        className={head.isHollow ? 'live-score-head is-hollow' : 'live-score-head'}
        cx={x + head.headX}
        cy={y}
        rx={HEAD_RADIUS_X}
        ry={HEAD_RADIUS_Y}
      />
      {dots.map((dot) => (
        <circle
          key={dot}
          className="live-score-head"
          cx={x + head.dotX + HEAD_RADIUS_X + dot * DOT_GAP}
          cy={stepY(head.range, head.dotStep)}
          r={DOT_RADIUS}
        />
      ))}
    </>
  );
}

// Every change writes the notes again from bar 1, so a head is drawn again only when it differs.
/** One sound's head, with a faint line after it as long as it sounds: a button carrying the block that gave it, so it can be found and changed. */
export const SoundHead = memo(function SoundHead({ head }: { head: DrawnHead }) {
  const { x } = head;
  const y = stepY(head.range, head.step);
  return (
    <g data-thread={head.thread}>
      <NoteTail headX={x + head.headX} endX={head.endX} y={y} />
      <g
        role="button"
        className="live-score-note"
        data-block={head.block}
        data-note={head.noteBlock}
        data-edit={head.edit}
        data-x={x}
        data-start={head.start}
        aria-label={head.label}
      >
        <title>{head.name}</title>
        <LedgerLines x={x + head.headX} step={head.step} clef={head.clef} range={head.range} />
        {head.sign !== undefined && <AccidentalSign alter={head.sign} x={x + head.signX} y={y} />}
        {head.drumHead === undefined ? (
          <OvalHead head={head} x={x} y={y} />
        ) : (
          <DrumHead head={head.drumHead} x={x} y={y} />
        )}
      </g>
    </g>
  );
}, isSameData);

/** Every head of a written staff. */
export function WrittenHeads({ plan, labels }: { plan: WrittenStaffPlan; labels: Labels }) {
  const timeline = useContext(TimelineContext);
  const { range, clef } = plan;
  return plan.notes.flatMap((note, noteIndex) =>
    note.sounds.map((sound, index) => (
      <SoundHead
        key={`${String(noteIndex)}-${String(index)}`}
        head={drawnHead({ timeline, note, sound, range, clef, labels })}
      />
    )),
  );
}
