import { useContext } from 'react';
import type { BarLine } from '../bars';
import { HEAD_WIDTH } from '../chord-places';
import type { CondensedGrandStaff } from '../condensed-score';
import type { CondensedVoice } from '../condensed-voices';
import type { Labels } from '../note-labels';
import { staffHeight } from '../staff-layout';
import type { PlannedNote } from '../written-notes';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { StaffFrame } from './staff-frame';
import { StaffSignatures } from './staff-signatures';
import { TimelineContext } from './timeline-context';
import { drawnHead, SoundHead } from './written-heads';
import { WrittenMarks } from './written-marks';
import { WrittenStems } from './written-stems';

type LayerProps = {
  grand: CondensedGrandStaff;
  voice: CondensedVoice;
  shift: number;
  labelsOf: (thread: number) => Labels;
};

// The notes of a voice that are moved right this far, as a plan the written staff's parts can draw.
function layerPlan({ grand, voice, shift }: LayerProps): WrittenStaffPlan {
  const isInLayer = (note: PlannedNote) => (voice.shifted.get(note) ?? 0) === shift;
  return {
    ...grand.plan,
    notes: voice.notes.filter(isInLayer),
    beams: voice.beams.filter((group) => group.some(isInLayer)),
    stemUp: voice.stemUp,
    tuplets: shift > 0 ? [] : voice.tuplets,
  };
}

// Each head is its own part's: its thread (for playback and its label) and its block.
function LayerHeads({ plan, props }: { plan: WrittenStaffPlan; props: LayerProps }) {
  const timeline = useContext(TimelineContext);
  const { voice, labelsOf } = props;
  const { range, clef } = plan;
  return plan.notes.flatMap((written, noteIndex) =>
    (voice.heads.get(written) ?? []).map(({ note, sound, thread }, index) => (
      <SoundHead
        key={`${String(noteIndex)}-${String(index)}`}
        head={drawnHead({ timeline, note, sound, range, clef, labels: labelsOf(thread), thread })}
      />
    )),
  );
}

function VoiceLayer(props: LayerProps) {
  const plan = layerPlan(props);
  return (
    <g transform={props.shift > 0 ? `translate(${String(props.shift)} 0)` : undefined}>
      <WrittenMarks plan={plan} />
      <LayerHeads plan={plan} props={props} />
      <WrittenStems plan={plan} />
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
        props={{ clef: 'grand', range, tempoWords }}
      />
      <WrittenMarks plan={tiePlan} />
      {grand.voices.flatMap((voice, index) =>
        [...new Set([0, HEAD_WIDTH, ...voice.shifted.values()])].map((shift) => (
          <VoiceLayer
            key={`${String(index)}-${String(shift)}`}
            grand={grand}
            voice={voice}
            shift={shift}
            labelsOf={labelsOf}
          />
        )),
      )}
    </svg>
  );
}
