import type { BarLine } from '../bars';
import type { CondensedGrandStaff } from '../condensed-score';
import type { CondensedVoice } from '../condensed-voices';
import type { Labels } from '../note-labels';
import { staffHeight, stepY } from '../staff-layout';
import type { PlannedNote } from '../written-notes';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { NoteTail, StaffFrame } from './staff-frame';
import { StaffSignatures } from './staff-signatures';
import { SoundHead } from './written-heads';
import { WrittenMarks } from './written-marks';
import { WrittenStems } from './written-stems';

// A voice moved right, for a unison of two values or a third voice, moves by one head's width.
const SHIFT_PIXELS = 9;

type LayerProps = {
  grand: CondensedGrandStaff;
  voice: CondensedVoice;
  isShifted: boolean;
  labelsOf: (thread: number) => Labels;
};

// The notes of a voice that are moved right, or those that are not, as a plan the written staff's parts can draw.
function layerPlan({ grand, voice, isShifted }: LayerProps): WrittenStaffPlan {
  const isInLayer = (note: PlannedNote) => voice.shifted.has(note) === isShifted;
  return {
    ...grand.plan,
    notes: voice.notes.filter(isInLayer),
    beams: voice.beams.filter((group) => group.some(isInLayer)),
    stemUp: voice.stemUp,
    tuplets: isShifted ? [] : voice.tuplets,
  };
}

// Each head is its own part's: its thread (for playback and its label) and its block.
function LayerHeads({ plan, props }: { plan: WrittenStaffPlan; props: LayerProps }) {
  const { voice, labelsOf } = props;
  return plan.notes.flatMap((note, noteIndex) =>
    (voice.heads.get(note) ?? []).map((head, index) => (
      <g key={`${String(noteIndex)}-${String(index)}`} data-thread={head.thread}>
        <NoteTail
          start={head.note.at}
          length={head.note.seconds}
          y={stepY(plan.range, head.sound.step)}
        />
        <SoundHead
          note={head.note}
          sound={head.sound}
          range={plan.range}
          clef={plan.clef}
          labels={labelsOf(head.thread)}
        />
      </g>
    )),
  );
}

function VoiceLayer(props: LayerProps) {
  const plan = layerPlan(props);
  return (
    <g transform={props.isShifted ? `translate(${String(SHIFT_PIXELS)} 0)` : undefined}>
      <WrittenMarks plan={plan} />
      <WrittenStems plan={plan} />
      <LayerHeads plan={plan} props={props} />
    </g>
  );
}

type CondensedStaffProps = {
  grand: CondensedGrandStaff;
  barLines: BarLine[];
  width: number;
  // The staff's own words, for its bar numbers and tempo; each head reads out its own part's.
  labels: Labels;
  labelsOf: (thread: number) => Labels;
};

/** Every pitched part on one grand staff, spaced by run time: the first part's bars, key, meter and tempo, each part's ties, and the voices with their stems. */
export function CondensedStaff(props: CondensedStaffProps) {
  const { grand, barLines, width, labels, labelsOf } = props;
  const tempoWords = (tempo: number) =>
    labels.words('tempoMark').replace('{bpm}', String(Math.round(tempo)));
  const { range } = grand.plan;
  const signaturePlan = { ...grand.plan, notes: grand.firstNotes };
  const tiePlan = { ...grand.plan, ties: grand.ties, stemUp: grand.tieStems };
  return (
    <svg className="live-score-staff" width={width} height={staffHeight(range)}>
      <StaffFrame clef="grand" range={range} barLines={barLines} width={width} labels={labels} />
      <StaffSignatures
        plan={signaturePlan}
        barLines={barLines}
        props={{ clef: 'grand', range, meterNumbers: labels.meterNumbers, tempoWords }}
      />
      <WrittenMarks plan={tiePlan} />
      {grand.voices.flatMap((voice, index) =>
        [false, true].map((isShifted) => (
          <VoiceLayer
            key={`${String(index)}-${String(isShifted)}`}
            grand={grand}
            voice={voice}
            isShifted={isShifted}
            labelsOf={labelsOf}
          />
        )),
      )}
    </svg>
  );
}
