import type { Change, Incoming, IncomingSlot, IncomingWay, Project } from '@rbs/plugin-api';
import type { ProgramSetup } from './program-setup';

/** The incoming project after the plugins' changes, and the plugin data changes for the project now. */
export type Adjusted = { incoming: Project; changes: Change[] };

// A plugin may only change blocks that are coming in, never the project's own blocks.
function setIncomingSlot(incoming: Project, { block, slot, value }: IncomingSlot): void {
  const found = incoming.blocks[block];
  if (found === undefined) throw new Error(`Block ${block} is not coming in`);
  found.slots = { ...found.slots, [slot]: structuredClone(value) };
}

/** Lets each plugin with `adjustIncoming` change the incoming slot values and its own plugin data, in load order (05 §10). */
export function adjustIncoming(
  incoming: Project,
  target: Project,
  {
    setup,
    way,
    assetIds,
  }: { setup: ProgramSetup; way: IncomingWay; assetIds: Incoming['assetIds'] },
): Adjusted {
  const adjusted = structuredClone(incoming);
  const changes: Change[] = [];
  for (const plugin of setup.plugins) {
    if (plugin.adjustIncoming === undefined) continue;
    const findBlock = (fullName: string) => setup.findBlock(fullName);
    const result = plugin.adjustIncoming({
      way,
      project: target,
      incoming: adjusted,
      assetIds,
      findBlock,
    });
    for (const slot of result.slots ?? []) setIncomingSlot(adjusted, slot);
    if (result.pluginData === undefined) continue;
    const before = target.pluginData[plugin.name];
    changes.push({ kind: 'setPluginData', plugin: plugin.name, before, after: result.pluginData });
  }
  return { incoming: adjusted, changes };
}
