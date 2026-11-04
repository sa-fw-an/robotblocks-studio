import { useState } from 'react';

/** What the score shows: staves or piano roll, separate parts or condensed, and View or Edit. Condensed is written on staves, so the piano roll shows the separate parts. It opens in View, so nothing changes by accident. */
export function usePartsView() {
  const [isPianoRoll, setIsPianoRoll] = useState(false);
  const [isCondensed, setIsCondensed] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const showPianoRoll = (isOn: boolean) => {
    setIsPianoRoll(isOn);
    if (isOn) setIsCondensed(false);
  };
  const showCondensed = (isOn: boolean) => {
    setIsCondensed(isOn);
    if (isOn) setIsPianoRoll(false);
  };
  return { isPianoRoll, isCondensed, isEditing, showPianoRoll, showCondensed, setIsEditing };
}

/** The score's view choices, as `usePartsView` gives them. */
export type PartsView = ReturnType<typeof usePartsView>;
