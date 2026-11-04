/** The plugin a full name belongs to: the part before the first dot, like `sea` for `sea.depth` (03 §5). */
export function pluginOfName(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}

/** A full name without its plugin: the part after the first dot, like `depth` for `sea.depth`. */
export function shortNameOf(fullName: string): string {
  return fullName.slice(fullName.indexOf('.') + 1);
}
