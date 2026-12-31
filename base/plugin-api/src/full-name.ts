/** The plugin a full name belongs to: the part before the first dot, like `sea` for `sea.depth`. */
export function pluginOfName(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}

/** The full name of the palette a block sits in: its own plugin's, by short name, or another plugin's, by full name, like `tools.tools`. */
export function fullPaletteName(blockName: string, palette: string): string {
  return palette.includes('.') ? palette : `${pluginOfName(blockName)}.${palette}`;
}
