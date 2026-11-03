/** The plugin a full name belongs to: the part before the first dot, like `sea` for `sea.depth` (03 §5). */
export function pluginOfName(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}
