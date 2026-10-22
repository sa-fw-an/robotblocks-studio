import type { KeyboardEvent } from 'react';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside a full-screen sheet: past the last control it goes to the first, and back (09 §6.3). */
export function trapTab(event: KeyboardEvent, sheet: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const controls = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = controls.at(0);
  const last = controls.at(-1);
  if (first === undefined || last === undefined) return;
  const isLeavingEnd = !event.shiftKey && document.activeElement === last;
  const isLeavingStart = event.shiftKey && document.activeElement === first;
  if (!isLeavingEnd && !isLeavingStart) return;
  event.preventDefault();
  (isLeavingEnd ? first : last).focus();
}
