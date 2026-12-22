import { useId } from 'react';
import type { ReactNode } from 'react';
import { Icon, isIconName } from '@rbs/plugin-api';

/** One preset card: the preset's id, and its title and one line about who it is for, in the current language.
    Its icon is one of the base's icon names; a preset from a file has none and shows the bookmark.
    The start's picker also shows its `picture`, the address of an SVG element drawn with `<use>` so it follows
    the theme, and its `color`, a block colour name like `logic.flow`. */
export type PresetCard = {
  id: string;
  title: string;
  about: string;
  icon?: string;
  picture?: string;
  color?: string;
};

type PresetCardsProps = {
  legend: string;
  help: string;
  presets: readonly PresetCard[];
  chosen: string;
  choose: (id: string) => void;
};

type CardProps = {
  preset: PresetCard;
  groupName: string;
  aboutId: string;
  isChosen: boolean;
  choose: () => void;
};

// The line about who the preset is for also shows as the card's tip, and screen readers read it with the card.
function PresetCardOption({ preset, groupName, aboutId, isChosen, choose }: CardProps): ReactNode {
  return (
    <label className="rbs-preset-card" data-tip={preset.about}>
      <input
        type="radio"
        name={groupName}
        value={preset.id}
        checked={isChosen}
        aria-describedby={aboutId}
        onChange={choose}
      />
      <span className="rbs-preset-icon">
        <Icon name={isIconName(preset.icon) ? preset.icon : 'bookmark'} />
      </span>
      <span className="rbs-preset-card-words">
        <span className="rbs-preset-title">{preset.title}</span>
        <span id={aboutId} className="rbs-preset-about">
          {preset.about}
        </span>
      </span>
    </label>
  );
}

// Radio buttons, so arrow keys move between cards and screen readers say which one is chosen.
export function PresetCards({
  legend,
  help,
  presets,
  chosen,
  choose,
}: PresetCardsProps): ReactNode {
  const groupName = useId();
  const helpId = useId();
  const aboutId = useId();
  return (
    <fieldset className="rbs-preset-group" aria-describedby={helpId}>
      <legend className="rbs-setting-name">{legend}</legend>
      <p id={helpId} className="rbs-setting-help">
        {help}
      </p>
      <div className="rbs-preset-cards">
        {presets.map((preset) => (
          <PresetCardOption
            key={preset.id}
            preset={preset}
            groupName={groupName}
            aboutId={`${aboutId}-${preset.id}`}
            isChosen={preset.id === chosen}
            choose={() => {
              choose(preset.id);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
