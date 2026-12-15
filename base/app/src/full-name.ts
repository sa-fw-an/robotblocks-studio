/** A full name without its plugin: the part after the first dot, like `depth` for `sea.depth`. */
export function shortNameOf(fullName: string): string {
  return fullName.slice(fullName.indexOf('.') + 1);
}
