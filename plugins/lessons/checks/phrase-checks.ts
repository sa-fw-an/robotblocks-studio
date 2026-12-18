import type { Project } from '@rbs/plugin-api';
import { calledActionNames, callsOfEachStart } from './action-calls';
import {
  actionsByName,
  actionsHolding,
  blocksNamed,
  slotText,
  stackTopsNamed,
  treeFrom,
  treeHasBlock,
} from './project-walk';

const DRUM_HIT = 'drums.play-drum';
// The drums the Phrase Maker lesson starts with.
const STARTER_DRUMS = ['ride-bell', 'snare', 'tom', 'kick'];
// Two halves make the two-part form; a third part or a third call makes a variation.
const PARTS_IN_FORM = 2;

function calledDrumActions(project: Project): string[] {
  const called = calledActionNames(project);
  return [...actionsHolding(project, [DRUM_HIT])].filter((name) => called.has(name));
}

/** True when Start calls at least two different actions that play drums. */
export function isTwoPartForm(project: Project): boolean {
  return calledDrumActions(project).length >= PARTS_IN_FORM;
}

// Counts the drum hits in every action, as the saved phrases hold them.
function drumHitsInActions(project: Project): number {
  let hits = 0;
  for (const id of actionsByName(project).values()) {
    const tree = treeFrom(project, project.blocks[id]?.inside?.do);
    hits += tree.filter((blockId) => project.blocks[blockId]?.name === DRUM_HIT).length;
  }
  return hits;
}

/** True when Start loops two drum phrases in a repeat, with at least `leastDrums` drum hits saved. */
export function isPhraseLessonDone(project: Project, leastDrums: number): boolean {
  const starts = stackTopsNamed(project, 'logic.start');
  const hasLoop = starts.some((id) => treeHasBlock(project, id, ['logic.repeat']));
  return hasLoop && isTwoPartForm(project) && drumHitsInActions(project) >= leastDrums;
}

/** True when a drum block names a drum the lesson didn't start with. */
export function hasChangedPhraseDrums(project: Project): boolean {
  return blocksNamed(project, [DRUM_HIT, 'drums.set-drum']).some((id) => {
    const drum = slotText(project, id, 'drum');
    return drum !== undefined && drum !== '' && !STARTER_DRUMS.includes(drum);
  });
}

/** True when there are more than two drum phrases, or Start plays them more than twice. */
export function hasCreatedPhraseVariation(project: Project): boolean {
  const drumActions = actionsHolding(project, [DRUM_HIT]);
  const drumCalls = callsOfEachStart(project)
    .flat()
    .filter((name) => drumActions.has(name));
  return drumActions.size > PARTS_IN_FORM || drumCalls.length > PARTS_IN_FORM;
}
