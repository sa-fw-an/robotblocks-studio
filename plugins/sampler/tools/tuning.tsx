import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ProjectAsset } from '@rbs/plugin-api';
import type { SoundPitchService } from '../../sound/services';
import { centerHz, centsAbove, HIGHEST_CENTS, LOWEST_CENTS, nearestNote } from '../center-pitch';
import { setSampleStep } from '../sampler-edits';
import type { ControlProps } from './sample-controls';

// The needle counts as in tune within this many cents either way.
const IN_TUNE_CENTS = 10;
const CENTS_PER_OCTAVE = 1200;

// A number of cents as v3 shows them: +12, 0 or -12.
function withSign(cents: number): string {
  return `${cents > 0 ? '+' : ''}${String(cents)}`;
}

// What the tuner knows about the sample's sound: nothing yet, its pitch, or that it has none.
type Reading = { kind: 'finding' } | { kind: 'found'; hz: number } | { kind: 'no-pitch' };

// A file this browser doesn't have, or one that isn't a sound, shows as having no pitch.
async function readPitch(api: PluginApi, asset: ProjectAsset): Promise<Reading> {
  const bytes = await api.assets.read(asset);
  if (bytes === undefined) return { kind: 'no-pitch' };
  const pitch = api.services.get<SoundPitchService>('sound.pitch');
  const hz = await pitch.findPitch(bytes).catch(() => undefined);
  return hz === undefined ? { kind: 'no-pitch' } : { kind: 'found', hz };
}

// Finds the pitch again each time the sample gets another sound file. The same hash is the
// same sound, so a fresh copy of the asset's entry doesn't read it again.
function useReading(api: PluginApi, asset: ProjectAsset): Reading {
  const [reading, setReading] = useState<Reading>({ kind: 'finding' });
  useEffect(() => {
    let isWanted = true;
    setReading({ kind: 'finding' });
    void readPitch(api, asset).then((found) => {
      if (isWanted) setReading(found);
    });
    return () => {
      isWanted = false;
    };
  }, [api, asset.hash]);
  return reading;
}

type TunerProps = { props: ControlProps; asset: ProjectAsset; cents: number };

/** v3's tuner: the sound's pitch, after the cents slider, against the note the sample says it is. */
function Tuner({ props, asset, cents }: TunerProps): ReactNode {
  const { api, sample } = props;
  const reading = useReading(api, asset);
  if (reading.kind === 'finding') return <p>{api.text.find('tool.finding')}</p>;
  if (reading.kind === 'no-pitch') return <p>{api.text.find('tool.noPitch')}</p>;
  const heardHz = reading.hz * 2 ** (cents / CENTS_PER_OCTAVE);
  const heard = nearestNote(heardHz);
  const target = `${sample.pitch}${String(sample.octave)}`;
  const off = Math.round(centsAbove(heardHz, centerHz(sample.pitch, sample.octave)));
  const words = api.text
    .find('tool.heard')
    .replace('{note}', `${heard.pitch}${String(heard.octave)}`)
    .replace('{hz}', heardHz.toFixed(1))
    .replace('{cents}', withSign(off))
    .replace('{target}', target);
  return (
    <>
      <Needle api={api} off={off} />
      <p>{words}</p>
    </>
  );
}

// A needle on a scale from 50 cents flat to 50 cents sharp, as v3's tuner draws one. The scale's
// drawing units are cents, so the needle sits at its own number.
function Needle({ api, off }: { api: PluginApi; off: number }): ReactNode {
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

function saveCents(props: ControlProps, cents: number): void {
  const { api, top } = props;
  api.program.apply(setSampleStep(api.program.read(), top, { slot: 'cents', value: cents }));
}

type CentsProps = {
  props: ControlProps;
  cents: number;
  onDrag: (cents: number | undefined) => void;
};

// v3's cents slider, its number and a Reset button. A drag is saved once, when it stops.
function CentsSlider({ props, cents, onDrag }: CentsProps): ReactNode {
  const { api, sample } = props;
  const finish = (): void => {
    if (cents !== sample.cents) saveCents(props, cents);
    onDrag(undefined);
  };
  return (
    <>
      <label className="sampler-field">
        <span>{api.text.find('sample-instrument.slots.cents')}</span>
        <input
          type="range"
          min={LOWEST_CENTS}
          max={HIGHEST_CENTS}
          step={1}
          value={cents}
          onChange={(event) => {
            onDrag(Number(event.target.value));
          }}
          onPointerUp={finish}
          onKeyUp={finish}
          onBlur={finish}
        />
      </label>
      <div className="rbs-tool-row">
        <output>{api.text.find('tool.centsShown').replace('{cents}', withSign(cents))}</output>
        <button
          type="button"
          disabled={sample.cents === 0}
          onClick={() => {
            saveCents(props, 0);
          }}
        >
          {api.text.find('tool.resetCents')}
        </button>
      </div>
    </>
  );
}

/** The tuner and the cents slider. The needle follows the slider while it drags. */
export function TuningSection(props: ControlProps): ReactNode {
  const { api, sample } = props;
  const [draft, setDraft] = useState<number | undefined>(undefined);
  const cents = draft ?? sample.cents;
  return (
    <fieldset className="sampler-tuning rbs-tool-box">
      <legend>{api.text.find('tool.tuner')}</legend>
      {sample.asset === undefined ? (
        <p>{api.text.find('tool.tuneWhat')}</p>
      ) : (
        <Tuner props={props} asset={sample.asset} cents={cents} />
      )}
      <CentsSlider props={props} cents={cents} onDrag={setDraft} />
    </fieldset>
  );
}
