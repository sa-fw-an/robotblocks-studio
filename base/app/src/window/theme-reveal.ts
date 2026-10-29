import './theme-reveal.css';
import { themeShown } from './use-window-look';

const PERCENT = 100;
const EXPAND_CLASS = 'rbs-theme-expand';
const CONTRACT_CLASS = 'rbs-theme-contract';
const FADE_CLASS = 'rbs-theme-fade';
// The same as --rbs-motion-calm, the fade's time in theme-reveal.css.
const FADE_MS = 350;
const ORIGIN_VARIABLES = ['--rbs-reveal-x', '--rbs-reveal-y', '--rbs-reveal-radius'];

// The newest reveal, so one that a second click cut short does not tidy away the newer one's origin.
let latestReveal = 0;

function farthestCorner(x: number, y: number): number {
  const width = window.innerWidth;
  const height = window.innerHeight;
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  );
}

// Percentages, because a HiDPI Chromium sizes the reveal's box in device pixels.
// A circle's % radius is measured against the diagonal divided by √2.
function setOrigin(origin: HTMLElement): void {
  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const radiusBase = Math.hypot(width, height) / Math.SQRT2;
  const page = document.documentElement.style;
  page.setProperty('--rbs-reveal-x', `${(x / width) * PERCENT}%`);
  page.setProperty('--rbs-reveal-y', `${(y / height) * PERCENT}%`);
  page.setProperty('--rbs-reveal-radius', `${(farthestCorner(x, y) / radiusBase) * PERCENT}%`);
}

function clearReveal(): void {
  const page = document.documentElement;
  page.classList.remove(EXPAND_CLASS, CONTRACT_CLASS);
  for (const name of ORIGIN_VARIABLES) page.style.removeProperty(name);
}

function isLightNext(nextTheme: string): boolean {
  const isDarkPreferred = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isMoreContrastPreferred = window.matchMedia('(prefers-contrast: more)').matches;
  return themeShown(nextTheme, isDarkPreferred, isMoreContrastPreferred) === 'light';
}

// Without view transitions, the colours fade into the new theme instead of a circle growing.
function fadeTheme(swap: () => void): void {
  const reveal = ++latestReveal;
  const page = document.documentElement;
  page.classList.add(FADE_CLASS);
  swap();
  window.setTimeout(() => {
    if (reveal === latestReveal) page.classList.remove(FADE_CLASS);
  }, FADE_MS);
}

/** Changes the theme with a circle that grows from `origin` (to a dark theme) or shrinks into it (to Light). Without view transitions the colours fade; with less motion asked for, the swap is instant. */
export async function revealTheme(
  origin: HTMLElement,
  nextTheme: string,
  swap: () => void,
): Promise<void> {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // People who asked for less motion get a plain swap.
  if (isMotionReduced) {
    swap();
    return;
  }
  if (!('startViewTransition' in document)) {
    fadeTheme(swap);
    return;
  }
  const reveal = ++latestReveal;
  setOrigin(origin);
  const page = document.documentElement;
  page.classList.remove(EXPAND_CLASS, CONTRACT_CLASS);
  page.classList.add(isLightNext(nextTheme) ? CONTRACT_CLASS : EXPAND_CLASS);
  try {
    await document.startViewTransition(swap).finished;
  } finally {
    // The reveal pauses every animation on the page, so it is cleared even when the swap fails.
    if (reveal === latestReveal) clearReveal();
  }
}
