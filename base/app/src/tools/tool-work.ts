import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

/** Where a tool's work belongs: a project, and the tool block in it that opened the tool, or '' when none did. */
export type WorkPlace = { project: string; from: string };

// Only the newest are kept, so the setting stays small.
const KEPT_WORK = 20;

/** The user setting that keeps one tool's work, one value for each tool block in each project. Never in the project. */
export function toolWorkSetting(tool: string): string {
  return `app.toolWork.${tool}`;
}

function isAt(kept: PlainValue, place: WorkPlace): boolean {
  return isPlainObject(kept) && kept.project === place.project && kept.from === place.from;
}

/** The work kept for this place, or undefined when there is none. */
export function readWork(stored: PlainValue | undefined, place: WorkPlace): PlainValue | undefined {
  const kept = isList(stored) ? stored.find((each) => isAt(each, place)) : undefined;
  return isPlainObject(kept) ? kept.work : undefined;
}

/** Every kept work with this place's put first, in place of the one kept before, the oldest dropped. */
export function withWork(
  stored: PlainValue | undefined,
  place: WorkPlace,
  work: PlainValue,
): PlainValue {
  const others = isList(stored) ? stored.filter((each) => !isAt(each, place)) : [];
  return [{ ...place, work }, ...others].slice(0, KEPT_WORK);
}
