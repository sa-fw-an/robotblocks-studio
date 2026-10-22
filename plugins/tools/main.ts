import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';
import { addStackStep } from './new-stack';
import type { ToolsService } from './services';
import { listSetup } from './setup-blocks';

const service: ToolsService = { listSetup, addStackStep };

// The palette each tool plugin puts its tool block in, as `tools.tools`, and the service every tool uses (11 §6.1).
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools' }],
  colors,
  start(api) {
    api.services.provide('tools', service);
  },
});
