import type { ReactNode } from 'react';

// What one toolbar button says and shows: its words and its icon.
type ButtonFace = { words: string; icon: ReactNode };

type IconWordsButtonProps = { face: ButtonFace; isPressed: boolean; onPress: () => void };

/** A small toolbar button that shows its icon. Its words are its name, shown as a tip on hover and on keyboard focus, and beside the icon on a touch screen, which has no hover. */
export function IconWordsButton({ face, isPressed, onPress }: IconWordsButtonProps) {
  return (
    <button
      type="button"
      className="rbs-icon-button live-score-icon-button"
      aria-label={face.words}
      data-tip={face.words}
      aria-pressed={isPressed}
      onClick={onPress}
    >
      {face.icon}
      <span className="live-score-words" aria-hidden="true">
        {face.words}
      </span>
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
