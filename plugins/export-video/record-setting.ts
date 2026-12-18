import type { SettingDefinition } from '@rbs/plugin-api';

/** What Record films: the whole window with its sound, or only the stage, without sound. */
export const recordWhatSetting = {
  name: 'recordWhat',
  label: 'export-video.settings.recordWhat.label',
  scope: 'user',
  type: 'choice',
  default: 'window',
  choices: ['window', 'stage'],
} satisfies SettingDefinition;
