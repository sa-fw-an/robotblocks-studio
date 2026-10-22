/** Moves focus to the next (1) or previous (-1) space that is shown, in the F6 order of 09 §13.1. Gives back that space. */
export function focusNextSpace(root: HTMLElement, step: 1 | -1): HTMLElement | undefined {
  // The spaces are in the page in F6 order. The stage card sits inside the workspace, after its blocks.
  const spaces = [...root.querySelectorAll<HTMLElement>('[data-space]')];
  const current = spaces.findLastIndex((space) => space.contains(document.activeElement));
  const next =
    current === -1
      ? spaces.at(step === 1 ? 0 : -1)
      : spaces[(current + step + spaces.length) % spaces.length];
  next?.focus();
  return next;
}
