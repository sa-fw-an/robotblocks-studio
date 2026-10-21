/** One block's words in a plugin's text file, under its short name. The label holds only words: slots sit down the right edge (04 §10). */
export type BlockText = {
  label: string;
  help: string;
  // A short name for each slot, by slot name.
  slots: Record<string, string>;
  // A label for each mouth, by mouth name. Only blocks with two or more mouths show them.
  mouths: Record<string, string>;
};
