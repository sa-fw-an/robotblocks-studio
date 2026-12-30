import { nameKey } from '@rbs/plugin-api';
import type { PluginApi, Project, SlotDefinition } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';

/** One slot of a block in the program: its value, and the full name of the block it names, like `logic.action`, if any. */
type NameSlot = { block: string; blockName: string; type: string; value: unknown; kind?: string };

function kindOf({ options }: SlotDefinition): string | undefined {
  return options !== undefined && 'kind' in options ? options.kind : undefined;
}

function listSlots(api: PluginApi, project: Project): NameSlot[] {
  const definitions = new Map(api.blocks.list().map(({ name, definition }) => [name, definition]));
  return Object.entries(project.blocks).flatMap(([block, { name: blockName, slots }]) =>
    Object.entries(definitions.get(blockName)?.slots ?? {}).map(([name, slot]) => {
      const kind = kindOf(slot);
      const isStart = kind !== undefined && definitions.get(kind)?.shape === 'start';
      const value = slots?.[name] ?? slot.default;
      return { block, blockName, type: slot.type, value, ...(isStart ? { kind } : {}) };
    }),
  );
}

// "Ann 2" is what a second start block called Ann goes by.
function keyOf(name: string): string {
  return nameKey(name).replace(/ \d+$/, '');
}

function quoted(names: readonly unknown[]): string {
  return names.map((name) => `"${String(name)}"`).join(', ');
}

// A name that is a text anywhere else is let through: a block may give it to another while the program runs.
function lostBlockName(slots: readonly NameSlot[], slot: NameSlot): string | undefined {
  const { kind, value } = slot;
  if (kind === undefined || slot.blockName === kind || typeof value !== 'string') return undefined;
  const others = slots.filter((other) => other.kind !== kind || other.blockName === kind);
  const isElsewhere = others.some(
    (other) => typeof other.value === 'string' && keyOf(other.value) === keyOf(value),
  );
  const holders = slots.filter(({ blockName, type }) => blockName === kind && type !== 'file');
  const hasPluggedName = holders.some((holder) => typeof holder.value !== 'string');
  if (isElsewhere || hasPluggedName) return undefined;
  const names = holders.map((holder) => holder.value).filter((name) => name !== '');
  const isCalled = `no ${kind.replace('.', ' ')} block is called ${quoted([value])}`;
  return `${isCalled}. ${names.length === 0 ? 'None has a name' : `Their names are ${quoted(names)}`}`;
}

// The sound plugin's own instruments never change. Any other may be made by a block, so it is let through.
function lostInstrument(api: PluginApi, { type, value }: NameSlot): string | undefined {
  if (type !== 'sound.instrument' || typeof value !== 'string') return undefined;
  const sound = api.services.find<SoundService>('sound');
  if (sound === undefined || !value.startsWith('sound.')) return undefined;
  if (sound.listInstruments().includes(value)) return undefined;
  const names = quoted(sound.listTunedInstruments());
  return `no instrument is called ${quoted([value])}. One that a block here makes is called as that block's help says. The others are ${names}`;
}

/** The first name in the program's new blocks that surely leads nowhere, in words for the AI that say which
 * names there are, or undefined. A trial run misses these: a stack may wait for a click, and a sound falls back. */
export function findLostName(
  api: PluginApi,
  project: Project,
  isNew: (block: string) => boolean,
): string | undefined {
  const slots = listSlots(api, project);
  return slots
    .filter(({ block }) => isNew(block))
    .map((slot) => lostBlockName(slots, slot) ?? lostInstrument(api, slot))
    .find((problem) => problem !== undefined);
}
