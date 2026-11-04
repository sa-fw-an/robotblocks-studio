import type { DrumHead as DrumHeadShape } from '../../score/services';
import { writtenLabel, writtenPitchName } from '../note-labels';
import type { Labels } from '../note-labels';
import { stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { dotStep } from '../staff-symbols';
import { timeX } from '../timeline';
import type { WrittenStaffPlan } from '../written-staff-plan';
import type { PlannedNote, PlannedSound } from '../written-notes';
import { AccidentalSign } from './accidental-sign';
import { LedgerLines, NoteTail } from './staff-frame';

// Half the width and height of an oval note head, in pixels.
const HEAD_RADIUS_X = 4.5;
const HEAD_RADIUS_Y = 3.5;
const DRUM_HEAD_SIZE = 4;
const ACCIDENTAL_GAP = 11;
const DOT_GAP = 4;
const DOT_RADIUS = 1.2;
// Whole and half notes have hollow heads.
const LONGEST_FILLED_BOTTOM = 4;

// The corners of a diamond head and of a triangle head, pointing up, around (0, 0).
const DRUM_HEAD_CORNERS: Partial<Record<DrumHeadShape, number[][]>> = {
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
function DrumHead({ head, x, y }: { head: DrumHeadShape; x: number; y: number }) {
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

// A head on a line has its dots in the space above it.
function OvalHead({ note, x, y, dotY }: { note: PlannedNote; x: number; y: number; dotY: number }) {
  const isHollow = note.written.value.bottom < LONGEST_FILLED_BOTTOM;
  const dots = [...Array(note.written.dots).keys()].map((index) => index + 1);
  return (
    <>
      <ellipse
        className={isHollow ? 'live-score-head is-hollow' : 'live-score-head'}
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
          cy={dotY}
          r={DOT_RADIUS}
        />
      ))}
    </>
  );
}

// A percussion line has one line, so its sounds can't be dragged to another drum.
function editOf(sound: PlannedSound): string | undefined {
  if (sound.pitch !== undefined) return 'pitch';
  return sound.drum?.staff === 'kit' ? 'drum' : undefined;
}

type SoundProps = {
  note: PlannedNote;
  sound: PlannedSound;
  range: StaffRange;
  clef: Clef;
  labels: Labels;
};

/** One sound's head: a button carrying the block that gave it, so it can be found and changed (11 §6.4). */
export function SoundHead({ note, sound, range, clef, labels }: SoundProps) {
  const x = timeX(note.at);
  const y = stepY(range, sound.step);
  const name = sound.pitch === undefined ? (sound.drum?.name ?? '') : writtenPitchName(sound.pitch);
  return (
    <g
      role="button"
      className="live-score-note"
      data-block={sound.block}
      data-note={note.written.source?.block}
      data-edit={editOf(sound)}
      data-x={x}
      data-start={note.at}
      aria-label={writtenLabel(labels, name, note)}
    >
      <title>{name}</title>
      <LedgerLines x={x} step={sound.step} clef={clef} range={range} />
      {sound.sign !== undefined && (
        <AccidentalSign alter={sound.sign} x={x - ACCIDENTAL_GAP} y={y} />
      )}
      {sound.drum === undefined ? (
        <OvalHead note={note} x={x} y={y} dotY={stepY(range, dotStep(sound.step))} />
      ) : (
        <DrumHead head={sound.drum.head} x={x} y={y} />
      )}
    </g>
  );
}

/** Every head of a written staff, each with a faint line after it as long as it sounds. */
export function WrittenHeads({ plan, labels }: { plan: WrittenStaffPlan; labels: Labels }) {
  const { range, clef } = plan;
  return plan.notes.flatMap((note, noteIndex) =>
    note.sounds.map((sound, index) => (
      <g key={`${String(noteIndex)}-${String(index)}`}>
        <NoteTail start={note.at} length={note.seconds} y={stepY(range, sound.step)} />
        <SoundHead note={note} sound={sound} range={range} clef={clef} labels={labels} />
      </g>
    )),
  );
}
