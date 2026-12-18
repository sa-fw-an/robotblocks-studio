import type { ReactNode } from 'react';
import type { SynthDesign } from '../../sound/services';

const WIDTH = 240;
const HEIGHT = 64;
const EDGE = 4;
// The note is held for this long between decay and release, so the sustain level shows as a flat line.
const HOLD_SECONDS = 0.4;
// A part of 0 seconds still gets a sliver, so its corner shows.
const SHORTEST_SECONDS = 0.02;

/** The points of the envelope's shape: up in the attack, down to the sustain level, held, then down in the release. */
export function envelopePoints(envelope: SynthDesign['envelope']): string {
  const attack = Math.max(SHORTEST_SECONDS, envelope.attack);
  const decay = Math.max(SHORTEST_SECONDS, envelope.decay);
  const release = Math.max(SHORTEST_SECONDS, envelope.release);
  const total = attack + decay + HOLD_SECONDS + release;
  const xAt = (seconds: number) => EDGE + (seconds / total) * (WIDTH - 2 * EDGE);
  const yAt = (level: number) => HEIGHT - EDGE - level * (HEIGHT - 2 * EDGE);
  const corners = [
    [0, 0],
    [attack, 1],
    [attack + decay, envelope.sustain],
    [attack + decay + HOLD_SECONDS, envelope.sustain],
    [total, 0],
  ] as const;
  return corners
    .map(([seconds, level]) => `${xAt(seconds).toFixed(1)},${yAt(level).toFixed(1)}`)
    .join(' ');
}

/** A small drawing of how loud a note of the timbre is over time, so the four sliders can be seen at once. */
export function EnvelopePicture({ envelope }: { envelope: SynthDesign['envelope'] }): ReactNode {
  return (
    <svg className="timbre-envelope" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <polyline points={envelopePoints(envelope)} />
    </svg>
  );
}
