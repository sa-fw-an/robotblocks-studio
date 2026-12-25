import { useState } from 'react';
import type { ReactNode } from 'react';
import { useEnterKeys } from '@rbs/plugin-api';
import { HIGHEST_TEMPO, LOWEST_TEMPO, isTempo } from '../tune/saved-tune';

type BoxProps = {
  label: string;
  bpm: number;
  isDisabled: boolean;
  setBpm: (bpm: number) => void;
};

/** The tempo to type. It counts when Enter is pressed or the box is left, so typing 120 doesn't stop at 1. */
export function TempoBox({ label, bpm, isDisabled, setBpm }: BoxProps): ReactNode {
  const [typed, setTyped] = useState<string>();
  const take = () => {
    const tempo = Number(typed ?? bpm);
    if (isTempo(tempo) && tempo !== bpm) setBpm(tempo);
    setTyped(undefined);
  };
  const enterKeys = useEnterKeys(take);
  return (
    <label className="rbs-tool-field hum-tempo">
      {label}
      <input
        type="number"
        min={LOWEST_TEMPO}
        max={HIGHEST_TEMPO}
        value={typed ?? String(bpm)}
        disabled={isDisabled}
        onChange={(event) => {
          setTyped(event.currentTarget.value);
        }}
        onBlur={take}
        {...enterKeys}
      />
    </label>
  );
}
