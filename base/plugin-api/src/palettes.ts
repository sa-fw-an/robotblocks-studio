/** A palette a plugin adds: a group of blocks with one of the plugin's own colour names, like `flow` (04 §9, 08 §5). */
export type PaletteDefinition = {
  name: string;
  color: string;
  // The name of one of the base's icons, shown beside the palette's name. An unknown name shows none (08 §5).
  icon?: string;
};
