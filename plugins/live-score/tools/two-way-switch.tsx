type TwoWaySwitchProps = {
  // The group's name, and the words on its off and on halves.
  label: string;
  offWords: string;
  onWords: string;
  isOn: boolean;
  setIsOn: (isOn: boolean) => void;
};

/** Two halves of one framed switch, like Staff and Piano roll: the pressed half is the one chosen. */
export function TwoWaySwitch({ label, offWords, onWords, isOn, setIsOn }: TwoWaySwitchProps) {
  return (
    <div role="group" aria-label={label} className="live-score-switch">
      <button
        type="button"
        aria-pressed={!isOn}
        onClick={() => {
          setIsOn(false);
        }}
      >
        {offWords}
      </button>
      <button
        type="button"
        aria-pressed={isOn}
        onClick={() => {
          setIsOn(true);
        }}
      >
        {onWords}
      </button>
    </div>
  );
}
