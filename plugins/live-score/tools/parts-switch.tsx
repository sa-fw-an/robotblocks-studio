import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

/** Which view the score shows: staves or piano roll, separate parts or condensed. Condensed is written on staves, so the piano roll shows the separate parts. */
export function usePartsView() {
  const [isPianoRoll, setIsPianoRoll] = useState(false);
  const [isCondensed, setIsCondensed] = useState(false);
  const showPianoRoll = (isOn: boolean) => {
    setIsPianoRoll(isOn);
    if (isOn) setIsCondensed(false);
  };
  const showCondensed = (isOn: boolean) => {
    setIsCondensed(isOn);
    if (isOn) setIsPianoRoll(false);
  };
  return { isPianoRoll, isCondensed, showPianoRoll, showCondensed };
}

type PartsSwitchProps = {
  api: PluginApi;
  isCondensed: boolean;
  setIsCondensed: (isCondensed: boolean) => void;
};

/** Separate parts and Condensed: two halves of one switch, like Staff and Piano roll. Condensed shows every pitched part on one grand staff (11 §6.4). */
export function PartsSwitch({ api, isCondensed, setIsCondensed }: PartsSwitchProps) {
  return (
    <div role="group" aria-label={api.text.find('condensed.parts')} className="live-score-switch">
      <button
        type="button"
        aria-pressed={!isCondensed}
        onClick={() => {
          setIsCondensed(false);
        }}
      >
        {api.text.find('condensed.separate')}
      </button>
      <button
        type="button"
        aria-pressed={isCondensed}
        onClick={() => {
          setIsCondensed(true);
        }}
      >
        {api.text.find('condensed.condensed')}
      </button>
    </div>
  );
}
