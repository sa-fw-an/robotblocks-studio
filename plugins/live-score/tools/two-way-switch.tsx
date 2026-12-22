import type { ReactNode } from 'react';

// What one toolbar button says and shows: its words and its icon.
type ButtonFace = { words: string; icon: ReactNode };

type IconWordsButtonProps = { face: ButtonFace; isPressed: boolean; onPress: () => void };

/** A small toolbar button: its icon with its words beside it. */
export function IconWordsButton({ face, isPressed, onPress }: IconWordsButtonProps) {
  return (
    <button
      type="button"
      className="live-score-icon-button"
      aria-pressed={isPressed}
      onClick={onPress}
    >
      {face.icon}
      {face.words}
    </button>
  );
}

type TwoWaySwitchProps = {
  // The group's name.
  label: string;
  off: ButtonFace;
  on: ButtonFace;
  isOn: boolean;
  setIsOn: (isOn: boolean) => void;
};

/** Two halves of one framed switch, like Staff and Piano roll: the pressed half is the one chosen. */
export function TwoWaySwitch({ label, off, on, isOn, setIsOn }: TwoWaySwitchProps) {
  return (
    <div role="group" aria-label={label} className="live-score-switch">
      <IconWordsButton
        face={off}
        isPressed={!isOn}
        onPress={() => {
          setIsOn(false);
        }}
      />
      <IconWordsButton
        face={on}
        isPressed={isOn}
        onPress={() => {
          setIsOn(true);
        }}
      />
    </div>
  );
}
