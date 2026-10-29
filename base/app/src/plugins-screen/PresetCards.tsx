import { useId } from 'react';
import type { ReactNode } from 'react';

/** One preset card: the preset's id, and its title and one line about who it is for, in the current language (09 §5.1).
    The welcome shows its icon, one of the base's icon names, when it has one. */
export type PresetCard = { id: string; title: string; about: string; icon?: string };

type PresetCardsProps = {
  legend: string;
  presets: readonly PresetCard[];
  chosen: string;
  choose: (id: string) => void;
};

// Radio buttons, so arrow keys move between cards and screen readers say which one is chosen (09 §13).
export function PresetCards({ legend, presets, chosen, choose }: PresetCardsProps): ReactNode {
  const groupName = useId();
  return (
    <fieldset className="rbs-preset-cards">
      <legend>{legend}</legend>
      {presets.map((preset) => (
        <label key={preset.id} className="rbs-preset-card">
          <input
            type="radio"
            name={groupName}
            value={preset.id}
            checked={preset.id === chosen}
            onChange={() => {
              choose(preset.id);
            }}
          />
          <span className="rbs-preset-title">{preset.title}</span>
          <span className="rbs-preset-about">{preset.about}</span>
        </label>
      ))}
    </fieldset>
  );
}
