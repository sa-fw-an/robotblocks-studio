import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { ballPlace, fasterTempo, keepTempo, slowerTempo, tempoName } from './tempo-model';

const TRACK_WIDTH = 300;
const TRACK_HEIGHT = 40;
const BALL_RADIUS = 14;
// The slider covers the tempos people use most; the box still takes any tempo up to 1000.
const SLIDER_LOWEST = 30;
const SLIDER_HIGHEST = 240;

type RowProps = {
  api: PluginApi;
  index: number;
  bpm: number;
  beatsPlayed: number;
  isPlaying: boolean;
  // One tap is in, and the next one gives the tempo.
  isTapWaiting: boolean;
  tap: () => void;
  setTempo: (bpm: number) => void;
};

// The ball crosses the track once a beat, like a metronome's arm.
function MetronomeBall({ beatsPlayed, isPlaying }: Pick<RowProps, 'beatsPlayed' | 'isPlaying'>) {
  const place = isPlaying ? ballPlace(beatsPlayed) : 0;
  const x = BALL_RADIUS + place * (TRACK_WIDTH - 2 * BALL_RADIUS);
  return (
    <svg
      className="tempo-tool-track"
      viewBox={`0 0 ${TRACK_WIDTH} ${TRACK_HEIGHT}`}
      aria-hidden="true"
    >
      <rect
        width={TRACK_WIDTH}
        height={TRACK_HEIGHT}
        style={{
          fill: 'var(--ui-bg)',
          stroke: 'var(--ui-border)',
          rx: 'var(--rbs-radius-control)',
        }}
      />
      <circle cx={x} cy={TRACK_HEIGHT / 2} r={BALL_RADIUS} style={{ fill: 'var(--ui-accent)' }} />
    </svg>
  );
}

// The typed tempo counts when the box is left or Enter is pressed, so typing 120 doesn't stop at 1 (kept to 30).
function TempoBox({ api, bpm, setTempo }: Pick<RowProps, 'api' | 'bpm' | 'setTempo'>): ReactNode {
  // Undefined while nobody is typing, so the box shows the metronome's tempo.
  const [typed, setTyped] = useState<string | undefined>(undefined);
  const takeTyped = () => {
    if (typed !== undefined && typed !== '') setTempo(keepTempo(Number(typed)));
    setTyped(undefined);
  };
  return (
    <input
      type="number"
      className="tempo-tool-number"
      aria-label={api.text.find('bpm')}
      value={typed ?? bpm}
      onChange={(event) => {
        setTyped(event.target.value);
      }}
      onBlur={takeTyped}
      onKeyDown={(event) => {
        if (event.key === 'Enter') takeTyped();
      }}
    />
  );
}

function TapButton({ api, isTapWaiting, tap }: Pick<RowProps, 'api' | 'isTapWaiting' | 'tap'>) {
  return (
    <button type="button" className="rbs-tool-quiet" aria-keyshortcuts="T" onClick={tap}>
      {api.text.find(isTapWaiting ? 'tapAgain' : 'tap')}
    </button>
  );
}

function StepButton({
  label,
  icon,
  act,
}: {
  label: string;
  icon: 'minus' | 'plus';
  act: () => void;
}) {
  return (
    <button
      type="button"
      className="tempo-tool-step"
      aria-label={label}
      data-tip={label}
      onClick={act}
    >
      <Icon name={icon} />
    </button>
  );
}

function TempoSlider({
  api,
  bpm,
  setTempo,
}: Pick<RowProps, 'api' | 'bpm' | 'setTempo'>): ReactNode {
  return (
    <input
      type="range"
      className="tempo-tool-slider"
      aria-label={api.text.find('slider')}
      min={SLIDER_LOWEST}
      max={SLIDER_HIGHEST}
      value={Math.min(bpm, SLIDER_HIGHEST)}
      onChange={(event) => {
        setTempo(keepTempo(Number(event.target.value)));
      }}
    />
  );
}

/** One metronome: slower, its tempo, faster, a slider, tap tempo, and the ball that crosses once a beat. */
export function MetronomeRow(props: RowProps): ReactNode {
  const { api, bpm, setTempo } = props;
  const find = (key: string) => api.text.find(key);
  const label = find('metronome').replace('{number}', String(props.index + 1));
  return (
    <section
      role="group"
      aria-label={label}
      className="rbs-tool-card tempo-tool-card"
      data-metronome={props.index}
    >
      <h3 className="rbs-tool-heading">{label}</h3>
      <div className="tempo-tool-face">
        <StepButton
          label={find('slower')}
          icon="minus"
          act={() => {
            setTempo(slowerTempo(bpm));
          }}
        />
        <div className="tempo-tool-reading">
          <TempoBox api={api} bpm={bpm} setTempo={setTempo} />
          <span>{find('bpm')}</span>
        </div>
        <StepButton
          label={find('faster')}
          icon="plus"
          act={() => {
            setTempo(fasterTempo(bpm));
          }}
        />
      </div>
      <p className="tempo-tool-name">{find(`names.${tempoName(bpm)}`)}</p>
      <TempoSlider api={api} bpm={bpm} setTempo={setTempo} />
      <MetronomeBall beatsPlayed={props.beatsPlayed} isPlaying={props.isPlaying} />
      <TapButton api={api} isTapWaiting={props.isTapWaiting} tap={props.tap} />
    </section>
  );
}
