import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import colors from './colors';
import { addActionStep, addStacksStep, addStackStep } from './new-stack';
import type { ToolsService } from './services';
import { listOutside, listSetup } from './setup-blocks';
import { stillMade, writeAgainStep } from './write-again';

// The names of the blocks a click on which opens a tool.
function toolBlockNames(api: PluginApi): Set<string> {
  const tools = api.blocks
    .list()
    .filter(({ definition }) => definition.shape === 'start' && definition.trigger === 'tool');
  return new Set(tools.map(({ name }) => name));
}

function makeService(api: PluginApi): ToolsService {
  return {
    listSetup,
    addStackStep,
    addStacksStep,
    addActionStep,
    writeAgainStep,
    stillMade,
    blocksToUpdate: (project, kept, names) => {
      const made = stillMade(project, kept);
      if (made.length > 0) return made;
      const found = listOutside(project, names, toolBlockNames(api)).map(({ id }) => id);
      return found.length === 1 ? found : [];
    },
  };
}

// The groups the tools list shows tools under, in this order. A tool names one as its `group`, like `tools.make`.
const GROUP_NAMES = ['make', 'pitch', 'time', 'sound', 'check', 'bring', 'project'];
const toolGroups = GROUP_NAMES.map((name) => ({ name, title: `tools.groups.${name}` }));

// Each tool plugin puts its tool block on this palette, as `tools.tools`, and may use the service.
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools', icon: 'tool', area: 'none' }],
  colors,
  toolGroups,
  start(api) {
    api.services.provide('tools', makeService(api));
  },
});
