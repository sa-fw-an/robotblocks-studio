import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ProjectAsset } from '@rbs/plugin-api';
import { samplePeaks } from '../sample-peaks';

const BARS = 120;
const HEIGHT = 48;
// Any rate works: decoding only needs a context, and the drawing only needs the shape.
const DECODE_RATE = 44100;

// A file this browser doesn't have, or one that isn't a sound, has no waveform.
async function readPeaks(api: PluginApi, asset: ProjectAsset): Promise<number[] | undefined> {
  const bytes = await api.assets.read(asset);
  if (bytes === undefined) return undefined;
  const context = new OfflineAudioContext(1, 1, DECODE_RATE);
  const sound = await context.decodeAudioData(bytes.slice().buffer).catch(() => undefined);
  return sound === undefined ? undefined : samplePeaks(sound.getChannelData(0), BARS);
}

/** The sample's waveform: a bar for each part of the sound, as tall as its loudest moment. */
export function SampleWave({ api, asset }: { api: PluginApi; asset: ProjectAsset }): ReactNode {
  const [peaks, setPeaks] = useState<number[] | undefined>(undefined);
  useEffect(() => {
    let isWanted = true;
    void readPeaks(api, asset).then((found) => {
      if (isWanted) setPeaks(found);
    });
    return () => {
      isWanted = false;
    };
  }, [api, asset.hash]);
  if (peaks === undefined) return null;
  return (
    <svg
      className="sampler-wave"
      viewBox={`0 0 ${String(BARS)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={api.text.find('tool.wave')}
    >
      {peaks.map((peak, index) => {
        const height = Math.max(1, peak * HEIGHT);
        return (
          <rect
            key={index}
            x={index + 0.15}
            y={(HEIGHT - height) / 2}
            width={0.7}
            height={height}
          />
        );
      })}
    </svg>
  );
}
