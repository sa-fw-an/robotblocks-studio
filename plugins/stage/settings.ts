import type { PluginApi, SettingDefinition } from '@rbs/plugin-api';
import { findNamedColor, NAMED_COLORS } from './named-colors';
import type { StageColor } from './services';

/** When on, Play keeps the old drawing instead of clearing it (11 §5.2). */
export const keepDrawingSetting = {
  name: 'keepDrawing',
  label: 'stage.settings.keepDrawing.label',
  scope: 'project',
  type: 'yes-no',
  default: false,
} satisfies SettingDefinition;

/** The background the stage has before any block sets one, by colour name. */
export const backgroundSetting = {
  name: 'background',
  label: 'stage.settings.background.label',
  scope: 'project',
  type: 'choice',
  default: 'white',
  choices: Object.keys(NAMED_COLORS),
} satisfies SettingDefinition;

/** The colour the "default background" setting names. */
export function readDefaultBackground(api: PluginApi): StageColor {
  const name = api.settings.read(backgroundSetting);
  const color = findNamedColor(name);
  if (color === undefined) throw new Error(`The stage has no colour called "${name}"`);
  return color;
}
