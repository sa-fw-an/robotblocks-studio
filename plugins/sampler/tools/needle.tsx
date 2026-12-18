import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { HIGHEST_CENTS, LOWEST_CENTS } from '../center-pitch';

// The needle counts as in tune within this many cents either way.
const IN_TUNE_CENTS = 10;

/** A number of cents shown with its sign: +12, 0 or -12. */
export function withSign(cents: number): string {
  return `${cents > 0 ? '+' : ''}${String(cents)}`;
}

// The scale's drawing units are cents, so the needle sits at its own number.
/** A needle on a scale from 50 cents flat to 50 cents sharp. */
export function Needle({ api, off }: { api: PluginApi; off: number }): ReactNode {
  const shown = Math.min(Math.max(off, LOWEST_CENTS), HIGHEST_CENTS);
  return (
    <div className="sampler-needle">
      <span aria-hidden="true">{api.text.find('tool.flat')}</span>
      <svg
        role="meter"
        aria-label={api.text.find('tool.tuner')}
        aria-valuemin={LOWEST_CENTS}
        aria-valuemax={HIGHEST_CENTS}
        aria-valuenow={shown}
        viewBox={`${String(LOWEST_CENTS)} 0 ${String(HIGHEST_CENTS - LOWEST_CENTS)} 20`}
        preserveAspectRatio="none"
      >
        <rect
          className="sampler-in-tune"
          x={-IN_TUNE_CENTS}
          y={4}
          width={2 * IN_TUNE_CENTS}
          height={12}
        />
        <line className="sampler-scale" x1={LOWEST_CENTS} x2={HIGHEST_CENTS} y1={10} y2={10} />
        <line
          className="sampler-pointer"
          data-in-tune={Math.abs(off) <= IN_TUNE_CENTS}
          x1={shown}
          x2={shown}
          y1={0}
          y2={20}
        />
      </svg>
      <span aria-hidden="true">{api.text.find('tool.sharp')}</span>
    </div>
  );
}
