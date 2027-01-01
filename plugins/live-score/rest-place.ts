import { BASS_MIDDLE, stepY, TREBLE_MIDDLE } from './staff-layout';
import { timeX } from './timeline';
import type { Timeline } from './timeline';
import type { WrittenStaffPlan } from './written-staff-plan';
import type { PlannedNote } from './written-notes';

/** Which figure a rest is drawn with, and where: for a whole rest, y is the line it hangs from; for a half rest, the line it sits on; for the others, the line they are centred on. `flags` counts an eighth rest's and shorter's flags. */
export type RestPlace = {
  figure: 'whole' | 'half' | 'flagged';
  flags: number;
  x: number;
  y: number;
};

// Rests are centred on the middle line: B4 on a treble or drum staff, D3 on a bass staff.
function middleOf(plan: WrittenStaffPlan): number {
  return plan.clef === 'bass' ? BASS_MIDDLE : TREBLE_MIDDLE;
}

// A whole rest hangs from the fourth line, the one above the middle; on a one-line staff, from its only line.
function wholeRestLine(plan: WrittenStaffPlan): number {
  const middle = middleOf(plan);
  return plan.clef === 'line' ? middle : middle + 2;
}

/** Where a rest goes on its staff. A whole-bar rest is a whole rest in the middle of its bar, in any meter. */
export function restPlace(
  note: PlannedNote,
  plan: WrittenStaffPlan,
  timeline: Timeline,
): RestPlace {
  const isWholeBar = note.written.isWholeBarRest === true;
  const x = timeX(timeline, isWholeBar ? note.at + note.seconds / 2 : note.at);
  const bottom = note.written.value.bottom;
  if (isWholeBar || bottom === 1) {
    return { figure: 'whole', flags: 0, x, y: stepY(plan.range, wholeRestLine(plan)) };
  }
  const y = stepY(plan.range, middleOf(plan));
  if (bottom === 2) return { figure: 'half', flags: 0, x, y };
  return { figure: 'flagged', flags: Math.round(Math.log2(bottom / 4)), x, y };
}
