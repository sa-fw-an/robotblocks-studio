import type { KeyboardEvent } from 'react';
import { keyAsLeftToRight } from '../reading-direction';

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

/** The tab an arrow key moves to, going round at the ends. Right to left, the arrows follow the mirrored tabs (WAI-ARIA tabs pattern). */
export function tabAfterArrow<Tab>(
  event: KeyboardEvent,
  tabs: readonly Tab[],
  chosen: Tab,
): Tab | undefined {
  const step = ARROW_STEPS[keyAsLeftToRight(event)];
  if (step === undefined) return undefined;
  return tabs[(tabs.indexOf(chosen) + step + tabs.length) % tabs.length];
}
