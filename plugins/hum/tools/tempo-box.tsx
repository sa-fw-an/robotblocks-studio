import type { ReactNode } from 'react';
import { ToolNumberBox } from '@rbs/plugin-api';
import { HIGHEST_TEMPO, LOWEST_TEMPO, isTempo } from '../tune/saved-tune';

type BoxProps = {
  label: string;
  bpm: number;
  isDisabled: boolean;
  setBpm: (bpm: number) => void;
};

function readTempo(typed: string): number | undefined {
  const tempo = Number(typed);
  return isTempo(tempo) ? tempo : undefined;
}

/** The tempo, to type. */
export function TempoBox({ label, bpm, isDisabled, setBpm }: BoxProps): ReactNode {
  return (
    <label className="rbs-tool-field hum-tempo">
      {label}
      <ToolNumberBox
        min={LOWEST_TEMPO}
        max={HIGHEST_TEMPO}
        value={bpm}
        isDisabled={isDisabled}
        read={readTempo}
        onPick={setBpm}
      />
    </label>
  );
}
