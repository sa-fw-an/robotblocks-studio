/** The plugin a full name belongs to: the part before the first dot, like `sea` for `sea.depth`. */
export function pluginOfName(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}
