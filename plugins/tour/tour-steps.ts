/** One stop of the tour: the window part it points at, by tour target name, and its words' key (09 §11.3). */
export type TourStep = { target: string; text: string };

/** The tour's stops, in order: the palettes, the workspace, Play, the stage and Settings. */
export const TOUR_STEPS: readonly TourStep[] = [
  { target: 'palette.bar', text: 'steps.palettes' },
  { target: 'workspace', text: 'steps.workspace' },
  { target: 'run.controls', text: 'steps.play' },
  { target: 'stage', text: 'steps.stage' },
  { target: 'base.settings', text: 'steps.settings' },
];

/** A box on the page in CSS pixels, like `getBoundingClientRect` gives. */
export type Box = { left: number; top: number; right: number; bottom: number };

/** The size of the visible page in CSS pixels. */
export type Viewport = { width: number; height: number };

/** The size of the visible page now. */
export function readViewport(): Viewport {
  return { width: window.innerWidth, height: window.innerHeight };
}

/** The window part a tour target name points at, if it is on the page. Names, never page structure (09 §11.3). */
export function findTarget(name: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-rbs-target="${name}"]`);
}

// A target counts only when someone can see it: present, not hidden, drawn, and on screen (09 §11.3).
function isTargetShown(target: HTMLElement | null, viewport: Viewport): boolean {
  if (target === null || target.closest('[hidden]') !== null) return false;
  if (target.getClientRects().length === 0) return false;
  const box = target.getBoundingClientRect();
  const isOnScreen =
    box.right > 0 && box.bottom > 0 && box.left < viewport.width && box.top < viewport.height;
  return isOnScreen && box.right > box.left && box.bottom > box.top;
}

/** The steps whose targets can be seen now. A phone hides some, so its tour is shorter. */
export function listShownSteps(steps: readonly TourStep[], viewport: Viewport): TourStep[] {
  return steps.filter((step) => isTargetShown(findTarget(step.target), viewport));
}
