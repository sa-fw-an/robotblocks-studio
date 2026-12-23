import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundMicService } from '../../sound/services';
import { centerHz, centsAbove, nearestNote } from '../center-pitch';
import type { ControlProps } from './sample-controls';
import { Needle, withSign } from './needle';

// Quieter than this is the room, not someone singing or playing.
const LOUD_ENOUGH = 8;

/** What the microphone hears now, read on every screen frame while `isListening`. Undefined while it is quiet. */
function useHeardHz(api: PluginApi, isListening: boolean, stop: () => void): number | undefined {
  const [heardHz, setHeardHz] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!isListening) return;
    const mic = api.services.get<SoundMicService>('sound.mic');
    let frame = 0;
    let isClosed = false;
    const listen = () => {
      const { loudness, hz } = mic.read();
      setHeardHz(loudness >= LOUD_ENOUGH && hz > 0 ? hz : undefined);
      frame = requestAnimationFrame(listen);
    };
    void mic.open().then((isOpen) => {
      if (isClosed) return;
      if (isOpen) frame = requestAnimationFrame(listen);
      else stop();
    });
    return () => {
      isClosed = true;
      cancelAnimationFrame(frame);
      mic.close();
    };
  }, [api, isListening]);
  return heardHz;
}

/** The live tuner: sing or play into the microphone to see how far it is from the sample's note. */
export function LiveTuner({ api, sample }: ControlProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const [isListening, setIsListening] = useState(false);
  const heardHz = useHeardHz(api, isListening, () => {
    setIsListening(false);
  });
  const target = `${sample.pitch}${String(sample.octave)}`;
  const off =
    heardHz === undefined
      ? 0
      : Math.round(centsAbove(heardHz, centerHz(sample.pitch, sample.octave)));
  const heard = heardHz === undefined ? undefined : nearestNote(heardHz);
  return (
    <div className="sampler-live">
      <button
        type="button"
        aria-pressed={isListening}
        onClick={() => {
          setIsListening(!isListening);
        }}
      >
        <Icon name="mic" />
        {find('tool.listen')}
      </button>
      {isListening && <Needle api={api} off={off} />}
      {isListening && (
        <p>
          {heard === undefined
            ? find('tool.listening')
            : find('tool.liveHeard')
                .replace('{note}', `${heard.pitch}${String(heard.octave)}`)
                .replace('{cents}', withSign(off))
                .replace('{target}', target)}
        </p>
      )}
    </div>
  );
}
