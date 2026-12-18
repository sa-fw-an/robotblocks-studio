import { isList, isPlainObject } from '@rbs/plugin-api';
import musicMemory from './memory';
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

const START_BLOCK = 'logic.start';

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

// The Start a thread's sounds belong to: its home, so a listen action follows the stack it listens for,
// or for an on-every-beat helper, its owner's home. The helper keeps its own home, so it keeps its own turtle.
function soundingStack(ctx: BlockCtx): BlockId {
  const owner = ctx.sharedMemory(musicMemory).beatHelperOwners[String(ctx.thread.id)];
  if (owner === undefined) return ctx.thread.home;
  const ownerThread = ctx.listThreads().find((thread) => thread.id === owner);
  return ownerThread?.home ?? ctx.thread.home;
}

/** Whether this thread's sounds are dropped, read from the project now, so a change mid-run counts at once. */
export function isThreadSilent(ctx: BlockCtx): boolean {
  return isStackSilent(ctx.program.read(), soundingStack(ctx));
}

// Turns the choice on or off for this Start, as one edit step. Ids of deleted blocks are dropped on the way.
function makeToggleStep(project: Project, block: BlockId, choice: keyof StackSound): EditStep {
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
    isTicked: (project, block) => readStackSound(project).muted.includes(block),
    act: (project, block) => makeToggleStep(project, block, 'muted'),
  },
  {
    name: 'solo',
    block: START_BLOCK,
    label: 'music.menu.soloed',
    icon: 'speaker',
    isTicked: (project, block) => readStackSound(project).soloed.includes(block),
    act: (project, block) => makeToggleStep(project, block, 'soloed'),
  },
];
