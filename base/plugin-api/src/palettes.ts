/** A palette a plugin adds: a group of blocks with one of the plugin's own colour names, like `flow`. */
export type PaletteDefinition = {
  name: string;
  color: string;
  // The name of one of the base's icons, shown beside the palette's name. An unknown name shows none.
  icon?: string;
};
