import { isList, isPlainObject } from '@rbs/plugin-api';
import musicMemory from './memory';
import { FULL_MIX_VOLUME, mixVolumeOf } from './mix-volumes';
import type { MixSlider } from './mix-volumes';
import type {
  BlockCtx,
  BlockId,
  BlockMenuItemDefinition,
  EditStep,
  PlainValue,
  Project,
} from '@rbs/plugin-api';

/** The Start blocks whose stacks are muted, and those that are soloed, kept as music's plugin data. */
type StackSound = { muted: BlockId[]; soloed: BlockId[] };

/** The Start block Mute, Solo and the Mixer work on. It is logic's, so music finds it by its full name. */
export const START_BLOCK = 'logic.start';

// Plugin data comes from a project file, so only the text in each list is kept.
function readIds(value: PlainValue | undefined): BlockId[] {
  if (!isList(value)) return [];
  return value.filter((id) => typeof id === 'string');
}

function readStackSound(project: Project): StackSound {
  const data = project.pluginData.music;
  if (!isPlainObject(data)) return { muted: [], soloed: [] };
  return { muted: readIds(data.muted), soloed: readIds(data.soloed) };
}

/** Whether this Start is muted. */
export function isStackMuted(project: Project, stack: BlockId): boolean {
  return readStackSound(project).muted.includes(stack);
}

/** Whether this Start is soloed. */
export function isStackSoloed(project: Project, stack: BlockId): boolean {
  return readStackSound(project).soloed.includes(stack);
}

/** Whether a Start's stack is silent: it is muted, or another Start is soloed and it is not. */
export function isStackSilent(project: Project, stack: BlockId): boolean {
  const { muted, soloed } = readStackSound(project);
  if (muted.includes(stack)) return true;
  // Solo picks among Starts only, so a "when I receive" or sensor stack keeps sounding.
  if (project.blocks[stack]?.name !== START_BLOCK) return false;
  // A soloed Start that was deleted leaves its id behind, so it must not silence the rest.
  const isAnySoloed = soloed.some((id) => project.blocks[id] !== undefined);
  return isAnySoloed && !soloed.includes(stack);
}

// An on-every-beat helper keeps its own home, so it keeps its own turtle.
/** The Start a thread's sounds belong to: its home, so a listen action follows the stack it listens for, or for an on-every-beat helper, its owner's. */
export function soundingStack(ctx: BlockCtx): BlockId {
  const owner = ctx.sharedMemory(musicMemory).beatHelperOwners[String(ctx.thread.id)];
  return owner?.home ?? ctx.thread.home;
}

/** Whether this thread's sounds are dropped, read from the project now, so a change mid-run counts at once. */
export function isThreadSilent(ctx: BlockCtx): boolean {
  return isStackSilent(ctx.program.read(), soundingStack(ctx));
}

/** How loud a stack is heard: its volume in the mix, or 0 while it is silent. */
export function heardVolumeOf(project: Project, stack: BlockId, dragged: MixSlider | null): number {
  return isStackSilent(project, stack) ? 0 : mixVolumeOf(project, stack, dragged);
}

/** How loud this thread's sounds are heard, read from the project now, like `isThreadSilent`. Undefined when nothing turns them down. */
export function threadMixVolume(ctx: BlockCtx): number | undefined {
  const { draggedSlider } = ctx.sharedMemory(musicMemory);
  const volume = heardVolumeOf(ctx.program.read(), soundingStack(ctx), draggedSlider);
  return volume === FULL_MIX_VOLUME ? undefined : volume;
}

/** Turns the choice on or off for this Start, as one edit step. Ids of deleted blocks are dropped on the way. */
export function makeToggleStep(
  project: Project,
  block: BlockId,
  choice: keyof StackSound,
): EditStep {
  const sound = readStackSound(project);
  const isOn = sound[choice].includes(block);
  const others = sound[choice].filter((id) => id !== block);
  const after: StackSound = { ...sound, [choice]: isOn ? others : [...others, block] };
  const isKept = (id: BlockId) => project.blocks[id] !== undefined;
  // Music's plugin data holds more than these two lists, like named temperaments, so the rest is kept.
  const before = project.pluginData.music;
  const otherData = isPlainObject(before) ? before : {};
  return {
    label: `music.menu.${choice}`,
    source: 'user',
    changes: [
      {
        kind: 'setPluginData',
        plugin: 'music',
        before,
        after: {
          ...otherData,
          muted: after.muted.filter(isKept),
          soloed: after.soloed.filter(isKept),
        },
      },
    ],
    focus: [block],
  };
}

/** "Mute" and "Solo" in a Start block's menu, each ticked while it is on. */
export const STACK_SOUND_ITEMS: BlockMenuItemDefinition[] = [
  {
    name: 'mute',
    block: START_BLOCK,
    label: 'music.menu.muted',
    icon: 'hide',
    isTicked: (project, block) => isStackMuted(project, block),
    act: (project, block) => makeToggleStep(project, block, 'muted'),
  },
  {
    name: 'solo',
    block: START_BLOCK,
    label: 'music.menu.soloed',
    icon: 'speaker',
    isTicked: (project, block) => isStackSoloed(project, block),
    act: (project, block) => makeToggleStep(project, block, 'soloed'),
  },
];
