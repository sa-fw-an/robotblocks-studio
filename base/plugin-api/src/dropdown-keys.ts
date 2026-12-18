/** Where the highlight goes in an open dropdown list of `count` choices. The arrows stop at the ends. */
export function choiceAfterKey(key: string, index: number, count: number): number | undefined {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return Math.min(index + 1, count - 1);
  if (key === 'ArrowUp') return Math.max(index - 1, 0);
  return undefined;
}

/** The first choice whose words start with the typed letters, looking on from `from` and round to the top. */
export function findTypedChoice(
  labels: readonly string[],
  typed: string,
  from: number,
): number | undefined {
  const wanted = typed.toLocaleLowerCase();
  for (let step = 0; step < labels.length; step += 1) {
    const index = (from + step) % labels.length;
    if (labels[index]?.toLocaleLowerCase().startsWith(wanted) === true) return index;
  }
  return undefined;
}
