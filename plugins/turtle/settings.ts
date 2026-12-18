import type { SettingDefinition } from '@rbs/plugin-api';

/** When on, a turtle that goes off one edge of the stage comes back on the other side. A `wrap` block overrides it for the blocks inside. */
export const wrapAtEdgesSetting = {
  name: 'wrapAtEdges',
  label: 'turtle.settings.wrapAtEdges.label',
  scope: 'project',
  type: 'yes-no',
  default: true,
} satisfies SettingDefinition;
