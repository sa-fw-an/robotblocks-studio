type ModeSwitchProps = {
  words: (key: string) => string;
  isEditing: boolean;
  setIsEditing: (isEditing: boolean) => void;
};

/** View and Edit, two halves of one switch like Staff and Piano roll. View, the start, only shows; Edit lets the score change the blocks (11 §6.4). */
export function ModeSwitch({ words, isEditing, setIsEditing }: ModeSwitchProps) {
  return (
    <div role="group" aria-label={words('mode.label')} className="live-score-switch">
      <button
        type="button"
        aria-pressed={!isEditing}
        onClick={() => {
          setIsEditing(false);
        }}
      >
        {words('mode.view')}
      </button>
      <button
        type="button"
        aria-pressed={isEditing}
        onClick={() => {
          setIsEditing(true);
        }}
      >
        {words('mode.edit')}
      </button>
    </div>
  );
}
