import type { BlockId, Project } from '@rbs/plugin-api';
import {
  actionsHolding,
  blocksNamed,
  mouthChain,
  slotText,
  stackTopsNamed,
  treeFrom,
} from './project-walk';

const LOOP_BLOCKS = ['logic.repeat', 'logic.forever'];
const DRUM_BLOCKS = ['drums.play-drum', 'drums.set-drum'];
// A piano needs more than one key, and each key is its own turtle.
const LEAST_KEYS = 2;
// A metronome ticks and tocks: two different drums.
const LEAST_METRONOME_DRUMS = 2;

// The drums played anywhere inside a loop, by name.
function drumsInLoops(project: Project): Set<string> {
  const drums = new Set<string>();
  for (const loopId of blocksNamed(project, LOOP_BLOCKS)) {
    for (const id of treeFrom(project, project.blocks[loopId]?.inside?.do)) {
      const drum = DRUM_BLOCKS.includes(project.blocks[id]?.name ?? '')
        ? slotText(project, id, 'drum')
        : undefined;
      if (drum !== undefined && drum !== '') drums.add(drum);
    }
  }
  return drums;
}

/** True when a loop keeps playing at least two different drums. */
export function isMetronomeDone(project: Project): boolean {
  return drumsInLoops(project).size >= LEAST_METRONOME_DRUMS;
}

/** True when there are at least two turtles, a click on a turtle starts a stack, and an action plays a note. */
export function isPianoDone(project: Project): boolean {
  const hasClickStack = blocksNamed(project, ['sensors.when-turtle-clicked']).length > 0;
  const hasKeys = stackTopsNamed(project, 'logic.start').length >= LEAST_KEYS;
  const playingActions = actionsHolding(project, ['music.pitch', 'music.note', 'drums.play-drum']);
  return hasClickStack && hasKeys && playingActions.size > 0;
}

// The turtle's name: the last set-name in its Start stack, else the Start block's own name.
// A set-name inside a loop or an if may never run, so only the stack's own chain counts.
function turtleName(project: Project, startId: BlockId): string {
  const setNames = mouthChain(project, startId, 'do').filter(
    (id) => project.blocks[id]?.name === 'ensemble.set-name',
  );
  const lastSetName = setNames.at(-1);
  const name =
    lastSetName === undefined
      ? slotText(project, startId, 'name')
      : slotText(project, lastSetName, 'name');
  return (name ?? '').trim();
}

/** True when at least two turtles go by different names. */
export function hasNamedKeys(project: Project): boolean {
  const names = stackTopsNamed(project, 'logic.start').map((id) => turtleName(project, id));
  return new Set(names.filter((name) => name !== '')).size >= LEAST_KEYS;
}
