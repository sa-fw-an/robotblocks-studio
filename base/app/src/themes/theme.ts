import light from './light.json' with { type: 'json' };

/** One block colour name's colours in a theme, copied from v3's table for that theme (04 §9.1). */
export type BlockColors = { fill: string; stroke: string; highlight: string };

/** The window colour names every theme sets, like `ui.bg` (09 §8). */
export type UiColorName =
  | 'bg'
  | 'panel'
  | 'border'
  | 'text'
  | 'muted'
  | 'accent'
  | 'focus'
  | 'error'
  | 'warning'
  | 'success'
  // Words on a filled coloured button, like Play.
  | 'textOnColor'
  // The soft shadow under menus, pickers and dialogs.
  | 'shadow';

/** A theme: the window colours, the colour of words on blocks, and the colours of each block colour name it lists (09 §8). */
export type Theme = {
  ui: Record<UiColorName, string>;
  blockText: string;
  // How much contrast words need in this theme: 4.5 in Light and Dark, 7 in High contrast (09 §8).
  minimumContrast: number;
  // How bright the stage shows, 1 for as drawn. Dark dims it, so a white drawing doesn't glare; the drawing's own
  // colours, and every export, stay as the project made them (09 §8).
  stageBrightness: number;
  // By colour name, like `logic.flow`: v3's bright colours, the Classic block style. A name it doesn't list uses
  // the fallback rule (09 §8).
  blocks: Record<string, BlockColors>;
  // The Soft block style: the same hues, calmer. A theme without it, like High contrast, shows Classic for both.
  softBlocks?: Record<string, BlockColors>;
};

/** How blocks are coloured: Soft, calm colours, or Classic, v3's bright ones (09 §8). */
export type BlockStyle = 'soft' | 'classic';

/** The default theme (09 §8). */
export const lightTheme: Theme = light;

/** The CSS variable a theme sets for a window colour, like `--ui-bg`. Views use only these (08 §4.1). */
export function uiColorVariable(name: UiColorName): string {
  return `--ui-${name}`;
}

/** The CSS variables a theme sets for a block colour name, like `--block-logic-flow-fill` (08 §4.1). */
export function blockColorVariables(colorName: string): BlockColors {
  const start = `--block-${colorName.replaceAll('.', '-')}`;
  return { fill: `${start}-fill`, stroke: `${start}-stroke`, highlight: `${start}-highlight` };
}

/** The CSS variable a theme sets for the colour of words on blocks. */
export const BLOCK_TEXT_VARIABLE = '--block-text';

/** The CSS variable a theme sets for how bright the stage shows (09 §8). */
export const STAGE_BRIGHTNESS_VARIABLE = '--stage-brightness';
