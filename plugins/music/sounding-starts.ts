import { isList, nameKey, pluggedBlockId } from '@rbs/plugin-api';
import type {
  BlockId,
  PluginApi,
  Project,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import { START_BLOCK } from './stack-sound';

// Actions belong to logic, so music finds them by the Start block's full name.
const ACTION_BLOCK = 'logic.action';
// The plugins whose blocks can make a sound in the thread that runs them: program-blocks runs any block by name.
const SOUNDING_PLUGINS = ['music.', 'drums.', 'program-blocks.'];
const SOUNDING_BLOCKS = ['media.play-sound-file', 'media.speak'];

type NameSlots = ReadonlyMap<string, [string, SlotDefinition][]>;

function canSound(name: string): boolean {
  return (
    SOUNDING_BLOCKS.includes(name) || SOUNDING_PLUGINS.some((plugin) => name.startsWith(plugin))
  );
}

function namesAnAction({ type, options }: SlotDefinition): boolean {
  if (type !== 'name' || options === undefined) return false;
  return 'kind' in options && options.kind === ACTION_BLOCK;
}

// The slots that name an action, by the full name of each block that has one, like `logic.do`.
function findActionSlots(api: PluginApi): NameSlots {
  const found = new Map<string, [string, SlotDefinition][]>();
  for (const { name, definition } of api.blocks.list()) {
    // An action's own name slot says what it is called, not what it runs.
    if (name === ACTION_BLOCK) continue;
    const slots = Object.entries(definition.slots ?? {}).filter(([, slot]) => namesAnAction(slot));
    if (slots.length > 0) found.set(name, slots);
  }
  return found;
}

function pluggedIn(value: ProjectSlotValue): BlockId[] {
  const values = isList(value) ? value : [value];
  return values.flatMap((each) => pluggedBlockId(each) ?? []);
}

// An action named by a plugged block could be any of them, so all of them count.
function actionsNamed(project: Project, value: ProjectSlotValue | undefined): BlockId[] {
  const actions = project.stacks.filter(({ top }) => project.blocks[top]?.name === ACTION_BLOCK);
  const named = actions.filter(({ top }) => {
    const name = project.blocks[top]?.slots?.name ?? 'action';
    if (typeof name !== 'string' || typeof value !== 'string') return true;
    return nameKey(name) === nameKey(value);
  });
  return named.map(({ top }) => top);
}

// The blocks right after, inside and plugged into a block, and the actions it names.
function blocksFrom(project: Project, id: BlockId, actionSlots: NameSlots): BlockId[] {
  const block = project.blocks[id];
  if (block === undefined) return [];
  const actions = (actionSlots.get(block.name) ?? []).flatMap(([name, slot]) =>
    actionsNamed(project, block.slots?.[name] ?? slot.default),
  );
  const plugged = Object.values(block.slots ?? {}).flatMap(pluggedIn);
  const next = block.next === undefined ? [] : [block.next];
  return [...next, ...Object.values(block.inside ?? {}), ...plugged, ...actions];
}

function reachesSound(project: Project, top: BlockId, actionSlots: NameSlots): boolean {
  const waiting = [top];
  const seen = new Set<BlockId>(waiting);
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (canSound(project.blocks[id]?.name ?? '')) return true;
    for (const reached of blocksFrom(project, id, actionSlots)) {
      if (seen.has(reached)) continue;
      seen.add(reached);
      waiting.push(reached);
    }
  }
  return false;
}

/** A Start whose stack can make a sound, itself or in an action it names, and its place among all the Starts, from 0. */
export type SoundingStart = { stack: BlockId; place: number };

/** Every Start whose stack can make a sound, in stack order. One that only draws is left out. */
export function findSoundingStarts(api: PluginApi): SoundingStart[] {
  const project = api.program.read();
  const actionSlots = findActionSlots(api);
  return project.stacks
    .filter(({ top }) => project.blocks[top]?.name === START_BLOCK)
    .map(({ top }, place) => ({ stack: top, place }))
    .filter(({ stack }) => reachesSound(project, stack, actionSlots));
}
