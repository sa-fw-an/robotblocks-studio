import type { ReactNode } from 'react';
import { ToolNumberBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../../music/services';

type BoxProps = {
  api: PluginApi;
  bpm: number;
  isDisabled: boolean;
  setBpm: (bpm: number) => void;
};

/** The tempo, to type. */
export function TempoBox({ api, bpm, isDisabled, setBpm }: BoxProps): ReactNode {
  const { isTempo } = api.services.get<MusicTempoService>('music.tempo');
  const readTempo = (typed: string) => (isTempo(Number(typed)) ? Number(typed) : undefined);
  return (
    <label className="rbs-tool-field hum-tempo">
      {api.text.find('tempo')}
      <ToolNumberBox value={bpm} isDisabled={isDisabled} read={readTempo} onPick={setBpm} />
    </label>
  );
}
