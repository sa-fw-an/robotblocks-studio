export function countNotes(groups: number[][][]): number {
  let total = 0;
  for (const group of groups) {
    for (const bar of group) {
      for (const length of bar) {
        if (length > 0) total += 1;
      }
    }
  }
  return total;
}
