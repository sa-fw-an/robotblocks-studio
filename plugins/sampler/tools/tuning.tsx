import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ProjectAsset } from '@rbs/plugin-api';
import type { SoundPitchService } from '../../sound/services';
import { centerHz, centsAbove, HIGHEST_CENTS, LOWEST_CENTS, nearestNote } from '../center-pitch';
import { setSampleStep } from '../sampler-edits';
import { LiveTuner } from './live-tuner';
import { Needle, withSign } from './needle';
import type { ControlProps } from './sample-controls';

const CENTS_PER_OCTAVE = 1200;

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

/** The tuner: the sound's pitch, after the cents slider, against the note the sample says it is. */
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

function saveCents(props: ControlProps, cents: number): void {
  const { api, top } = props;
  api.program.apply(setSampleStep(api.program.read(), top, { slot: 'cents', value: cents }));
}

type CentsProps = {
  props: ControlProps;
  cents: number;
  onDrag: (cents: number | undefined) => void;
};

// The cents slider, its number and a Reset button. A drag is saved once, when it stops.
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
      <div className="sampler-cents">
        <output>{api.text.find('tool.centsShown').replace('{cents}', withSign(cents))}</output>
        <button
          type="button"
          className="rbs-tool-quiet"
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
    <section
      role="group"
      aria-label={api.text.find('tool.tuner')}
      className="rbs-tool-card sampler-tuning"
    >
      <h3 className="rbs-tool-heading">{api.text.find('tool.tuner')}</h3>
      {sample.asset === undefined ? (
        <p>{api.text.find('tool.tuneWhat')}</p>
      ) : (
        <Tuner props={props} asset={sample.asset} cents={cents} />
      )}
      <LiveTuner {...props} />
      <CentsSlider props={props} cents={cents} onDrag={setDraft} />
    </section>
  );
}
