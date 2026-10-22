import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { addTap, ballPlace, beatsGoneBy, fasterTempo, keepTempo, slowerTempo } from './tempo-model';

const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
const INPUT_STYLE: CSSProperties = { width: '6em' };
const TRACK_WIDTH = 300;
const TRACK_HEIGHT = 40;
const BALL_RADIUS = 14;

type RowProps = {
  api: PluginApi;
  number: number;
  bpm: number;
  elapsed: number;
  isPlaying: boolean;
  setTempo: (bpm: number) => void;
};

// The ball crosses the track once a beat, like v3's metronome (tempo.js _draw).
function MetronomeBall({
  bpm,
  elapsed,
  isPlaying,
}: Pick<RowProps, 'bpm' | 'elapsed' | 'isPlaying'>) {
  const place = isPlaying ? ballPlace(beatsGoneBy(elapsed, bpm)) : 0;
  const x = BALL_RADIUS + place * (TRACK_WIDTH - 2 * BALL_RADIUS);
  return (
    <svg
      viewBox={`0 0 ${TRACK_WIDTH} ${TRACK_HEIGHT}`}
      aria-hidden="true"
      style={{ width: '100%', maxWidth: TRACK_WIDTH }}
    >
      <rect
        width={TRACK_WIDTH}
        height={TRACK_HEIGHT}
        rx={8}
        style={{ fill: 'var(--ui-bg)', stroke: 'var(--ui-border)' }}
      />
      <circle cx={x} cy={TRACK_HEIGHT / 2} r={BALL_RADIUS} style={{ fill: 'var(--ui-accent)' }} />
    </svg>
  );
}

// The typed tempo counts when the box is left or Enter is pressed, so typing 120 doesn't stop at 1 (kept to 30).
function TempoBox({ api, bpm, setTempo }: Pick<RowProps, 'api' | 'bpm' | 'setTempo'>): ReactNode {
  const takeTyped = (text: string) => {
    const typed = Number(text);
    setTempo(Number.isFinite(typed) && text !== '' ? keepTempo(typed) : bpm);
  };
  return (
    <input
      key={bpm}
      type="number"
      aria-label={api.text.find('bpm')}
      defaultValue={bpm}
      style={INPUT_STYLE}
      onBlur={(event) => {
        takeTyped(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') takeTyped(event.currentTarget.value);
      }}
    />
  );
}

function TapButton({ api, setTempo }: Pick<RowProps, 'api' | 'setTempo'>): ReactNode {
  const [taps, setTaps] = useState<number[]>([]);
  return (
    <button
      type="button"
      onClick={() => {
        const tapped = addTap(taps, performance.now());
        setTaps(tapped.times);
        if (tapped.bpm !== undefined) setTempo(tapped.bpm);
      }}
    >
      {api.text.find(taps.length === 1 ? 'tapAgain' : 'tap')}
    </button>
  );
}

/** One metronome: slower, its tempo, faster, tap tempo, and the ball that crosses once a beat. */
export function MetronomeRow(props: RowProps): ReactNode {
  const { api, bpm, setTempo } = props;
  const label = api.text.find('metronome').replace('{number}', String(props.number));
  return (
    <div role="group" aria-label={label} style={{ display: 'grid', gap: 8 }}>
      <div style={ROW_STYLE}>
        <button
          type="button"
          onClick={() => {
            setTempo(slowerTempo(bpm));
          }}
        >
          {api.text.find('slower')}
        </button>
        <TempoBox api={api} bpm={bpm} setTempo={setTempo} />
        <button
          type="button"
          onClick={() => {
            setTempo(fasterTempo(bpm));
          }}
        >
          {api.text.find('faster')}
        </button>
        <TapButton api={api} setTempo={setTempo} />
      </div>
      <MetronomeBall bpm={bpm} elapsed={props.elapsed} isPlaying={props.isPlaying} />
    </div>
  );
}
