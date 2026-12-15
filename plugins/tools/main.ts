import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';
import { addActionStep, addStacksStep, addStackStep } from './new-stack';
import type { ToolsService } from './services';
import { listSetup } from './setup-blocks';

const service: ToolsService = { listSetup, addStackStep, addStacksStep, addActionStep };

// Each tool plugin puts its tool block on this palette, as `tools.tools`, and may use the service.
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools', icon: 'tool' }],
  colors,
  start(api) {
    api.services.provide('tools', service);
  },
});
