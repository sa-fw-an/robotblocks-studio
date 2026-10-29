import { definePlugin } from '@rbs/plugin-api';
import { freeActionName } from './action-name';
import colors from './colors';
import { addStackStep } from './new-stack';
import type { ToolsService } from './services';
import { listSetup } from './setup-blocks';

const service: ToolsService = { listSetup, addStackStep, freeActionName };

// Each tool plugin puts its tool block on this palette, as `tools.tools`, and may use the service (11 §6.1).
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools', icon: 'tool' }],
  colors,
  start(api) {
    api.services.provide('tools', service);
  },
});
