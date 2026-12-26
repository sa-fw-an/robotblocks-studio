import light from './light.json' with { type: 'json' };

/** One block colour name's colours in a theme. */
export type BlockColors = { fill: string; stroke: string; highlight: string };

/** The window colour names every theme sets, like `ui.bg`. */
export type UiColorName =
  | 'bg'
  | 'panel'
  | 'border'
  | 'text'
  | 'muted'
  // Words on a button or in a box that is off.
  | 'disabled'
  | 'accent'
  // Behind the chosen item of a list, the rail or a set of buttons.
  | 'selected'
  | 'focus'
  | 'error'
  | 'warning'
  | 'success'
  // Words on a filled coloured button, like Play.
  | 'textOnColor'
  // The soft shadow under menus, pickers and dialogs.
  | 'shadow';

/** A theme: the window colours, the colour of words on blocks, and the colours of each block colour name it lists. */
export type Theme = {
  ui: Record<UiColorName, string>;
  // One colour for each person who edits together, 8 in all. Words on them take `textOnColor`.
  people: string[];
  blockText: string;
  // How much contrast words need in this theme: 4.5 in Light and Dark, 7 in High contrast.
  minimumContrast: number;
  // How bright the stage shows, 1 for as drawn. Dark dims it, so a white drawing doesn't glare; the drawing's own
  // colours, and every export, stay as the project made them.
  stageBrightness: number;
  // By colour name, like `logic.flow`: bright colours, the Classic block style. A name it doesn't list uses
  // the fallback rule.
  blocks: Record<string, BlockColors>;
  // The Soft block style: the same hues, calmer. A theme without it, like High contrast, shows Classic for both.
  softBlocks?: Record<string, BlockColors>;
};

/** How blocks are coloured: Soft, calm colours, or Classic, bright ones. */
export type BlockStyle = 'soft' | 'classic';

/** The default theme. */
export const lightTheme: Theme = light;

/** The CSS variable a theme sets for a window colour, like `--ui-bg`. Views use only these. */
export function uiColorVariable(name: UiColorName): string {
  return `--ui-${name}`;
}

/** The CSS variable a theme sets for a person's colour, like `--ui-person-0`. */
export function personColorVariable(color: number): string {
  return `--ui-person-${color}`;
}

/** The CSS variables a theme sets for a block colour name, like `--block-logic-flow-fill`. */
export function blockColorVariables(colorName: string): BlockColors {
  const start = `--block-${colorName.replaceAll('.', '-')}`;
  return { fill: `${start}-fill`, stroke: `${start}-stroke`, highlight: `${start}-highlight` };
}

/** The CSS variable a theme sets for the colour of words on blocks. */
export const BLOCK_TEXT_VARIABLE = '--block-text';

/** The CSS variable a theme sets for the colour of words on a placeholder, which is the grey of `--ui-border`. */
export const PLACEHOLDER_TEXT_VARIABLE = '--block-placeholder-text';

/** The CSS variable a theme sets for how bright the stage shows. */
export const STAGE_BRIGHTNESS_VARIABLE = '--stage-brightness';

/** The intro's curtain and the words on it: black and white in every theme, like the gap between two film scenes. */
export const CURTAIN_COLORS = { background: '#000000', words: '#FFFFFF' };
