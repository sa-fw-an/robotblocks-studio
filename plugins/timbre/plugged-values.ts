import { isPlainObject, makeIdMaker, pluggedBlockId } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockId,
  PlainValue,
  PluginApi,
  Project,
  ProjectBlock,
  SentMessage,
  SlotDefinition,
} from '@rbs/plugin-api';
import { findStackTops, listMouth } from './mouth-chain';
import type { ChainLink } from './mouth-chain';

/** What each block plugged into a timbre gave when it was worked out, by the plugged block's id. */
export type PluggedValues = ReadonlyMap<BlockId, PlainValue>;

/** Every block's definition, by its full name: where a slot's default comes from. */
export type Definitions = ReadonlyMap<string, Readonly<BlockDefinition>>;

/** No values yet, so every plugged slot reads as its default. */
export const NO_PLUGGED_VALUES: PluggedValues = new Map();

/** A block of a timbre with its plugged slots filled in, and which slots those are. */
export type FilledLink = ChainLink & { pluggedSlots: string[] };

type PluggedSlot = { plugged: BlockId; slot: SlotDefinition };

// Working out a value takes a moment; one that waits forever must not hold up the instrument.
const LONGEST_SECONDS = 1;

/** The definition of every block that is on, music's effect blocks too. */
export function readDefinitions(api: PluginApi): Definitions {
  return new Map(api.blocks.list().map(({ name, definition }) => [name, definition]));
}

function listPluggedSlots(api: PluginApi, project: Project): PluggedSlot[] {
  const definitions = readDefinitions(api);
  const blocks = findStackTops(project, 'timbre.timbre').flatMap((top) =>
    listMouth(project, top).map((link) => link.block),
  );
  return blocks.flatMap((block) =>
    Object.entries(block.slots ?? {}).flatMap(([name, saved]) => {
      const plugged = pluggedBlockId(saved);
      const slot = definitions.get(block.name)?.slots?.[name];
      return plugged === undefined || slot === undefined ? [] : [{ plugged, slot }];
    }),
  );
}

/** The stacks a block can call by name, like actions. Play's own stacks would start the whole program. */
export function listCallableStacks(api: PluginApi, project: Project): Project['stacks'] {
  const callable = api.blocks
    .list()
    .filter(({ definition }) => definition.shape === 'start' && definition.trigger === 'call')
    .map((each) => each.name);
  return project.stacks.filter((stack) => callable.includes(project.blocks[stack.top]?.name ?? ''));
}

type Printing = { project: Project; slotOfPrint: Map<BlockId, PluggedSlot> };

// Each plugged block gets a stack of its own that prints it, so one that fails stops no other.
function makePrinting(api: PluginApi, project: Project, slots: PluggedSlot[]): Printing {
  const slotOfPrint = new Map<BlockId, PluggedSlot>();
  const blocks: Record<BlockId, ProjectBlock> = { ...project.blocks };
  const stacks = listCallableStacks(api, project);
  const makeId = makeIdMaker(project, 'plugged');
  for (const slot of slots) {
    const start = makeId();
    const print = makeId();
    blocks[start] = { name: 'logic.start', inside: { do: print } };
    blocks[print] = { name: 'logic.print', slots: { value: { block: slot.plugged } } };
    stacks.push({ top: start, x: 0, y: 0 });
    slotOfPrint.set(print, slot);
  }
  return { project: { ...project, blocks, stacks }, slotOfPrint };
}

// Printed words are text, so a number slot reads them back as a number, kept to the slot's limits.
function toSlotValue({ type, rules = {} }: SlotDefinition, text: string): PlainValue | undefined {
  if (type !== 'number') return text;
  const number = Number(text);
  if (text === '' || !Number.isFinite(number)) return undefined;
  const { min = -Infinity, max = Infinity, more = -Infinity } = rules;
  if (number <= more) return undefined;
  const kept = Math.min(max, Math.max(min, number));
  return rules.whole === true ? Math.round(kept) : kept;
}

function readPrinted(message: SentMessage, { slotOfPrint }: Printing): [BlockId, PlainValue][] {
  const { name, data } = message;
  if (name !== 'logic.printed' || !isPlainObject(data)) return [];
  const { block, text } = data;
  if (typeof block !== 'string' || typeof text !== 'string') return [];
  const printed = slotOfPrint.get(block);
  if (printed === undefined) return [];
  const value = toSlotValue(printed.slot, text);
  return value === undefined ? [] : [[printed.plugged, value]];
}

/** Works out every block plugged into the project's timbres, in a silent run apart from the program. One that fails, like a variable only the program sets, gives nothing. */
export async function workOutPlugged(api: PluginApi): Promise<PluggedValues> {
  const project = api.program.read();
  const slots = listPluggedSlots(api, project);
  if (slots.length === 0) return NO_PLUGGED_VALUES;
  const printing = makePrinting(api, project, slots);
  const render = await api.engine.renderHeadless(printing.project, { maxTime: LONGEST_SECONDS });
  return new Map(render.messages.flatMap((message) => readPrinted(message, printing)));
}

/** The link with its plugged slots holding what they gave. A slot with no value, like one whose plugged block gave nothing, holds its block's own default. */
export function fillPlugged(
  link: ChainLink,
  values: PluggedValues,
  definitions: Definitions,
): FilledLink {
  const slotDefinitions = Object.entries(definitions.get(link.block.name)?.slots ?? {});
  const slots: ProjectBlock['slots'] = Object.fromEntries(
    slotDefinitions.map(([name, slot]) => [name, slot.default]),
  );
  const pluggedSlots: string[] = [];
  for (const [name, saved] of Object.entries(link.block.slots ?? {})) {
    const plugged = pluggedBlockId(saved);
    if (plugged !== undefined) pluggedSlots.push(name);
    const value = plugged === undefined ? saved : values.get(plugged);
    if (value !== undefined && value !== null) slots[name] = value;
  }
  return { ...link, block: { ...link.block, slots }, pluggedSlots };
}
