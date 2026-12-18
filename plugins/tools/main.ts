import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';
import { addActionStep, addStacksStep, addStackStep } from './new-stack';
import type { ToolsService } from './services';
import { listSetup } from './setup-blocks';

const service: ToolsService = { listSetup, addStackStep, addStacksStep, addActionStep };

// The groups the tools list shows tools under, in this order. A tool names one as its `group`, like `tools.make`.
const GROUP_NAMES = ['make', 'pitch', 'time', 'sound', 'check', 'bring', 'project'];
const toolGroups = GROUP_NAMES.map((name) => ({ name, title: `tools.groups.${name}` }));

// Each tool plugin puts its tool block on this palette, as `tools.tools`, and may use the service.
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools', icon: 'tool' }],
  colors,
  toolGroups,
  start(api) {
    api.services.provide('tools', service);
  },
});
