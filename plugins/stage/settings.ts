import type { PluginApi, SettingDefinition } from '@rbs/plugin-api';
import { colorFromHex } from './color-model';
import { findNamedColor, NAMED_COLORS } from './named-colors';
import type { StageColor } from './services';

/** When on, Play keeps the old drawing instead of clearing it. */
export const keepDrawingSetting = {
  name: 'keepDrawing',
  label: 'stage.settings.keepDrawing.label',
  scope: 'project',
  type: 'yes-no',
  default: false,
} satisfies SettingDefinition;

// The background choice that follows the app's look: white in the project, the theme's backdrop on screen.
const FOLLOW_LOOK = 'look';

// The CSS variable the theme sets for the `stage.backdrop` colour name (colors.ts).
const BACKDROP_VARIABLE = '--block-stage-backdrop-fill';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** The background the stage has before any block sets one: the app's look, or a colour by name. */
export const backgroundSetting = {
  name: 'background',
  label: 'stage.settings.background.label',
  scope: 'project',
  type: 'choice',
  default: FOLLOW_LOOK,
  choices: [FOLLOW_LOOK, ...Object.keys(NAMED_COLORS)],
} satisfies SettingDefinition;

/** The colour the "default background" setting gives the project: what exports draw and blocks read. The app's
    look counts as white there, so a project reads and exports the same in every theme. */
export function readDefaultBackground(api: PluginApi): StageColor {
  const stored = api.settings.read(backgroundSetting);
  const name = stored === FOLLOW_LOOK ? 'white' : stored;
  const color = findNamedColor(name);
  if (color === undefined) throw new Error(`The stage has no colour called "${name}"`);
  return color;
}

/** The background the screen shows when no block has set one. With the app's look chosen it is the theme's
    backdrop, read from the page under `element`; otherwise it is the project's own colour. */
export function readScreenBackground(api: PluginApi, element: Element): StageColor {
  if (api.settings.read(backgroundSetting) !== FOLLOW_LOOK) return readDefaultBackground(api);
  // Read from the page, which is a checked boundary: a value that isn't a plain hex colour counts as white.
  const themed = getComputedStyle(element).getPropertyValue(BACKDROP_VARIABLE).trim();
  return HEX_COLOR.test(themed) ? colorFromHex(themed) : readDefaultBackground(api);
}
