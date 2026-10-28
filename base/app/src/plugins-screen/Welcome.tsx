import './welcome.css';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon, isIconName } from '../window/icons';
import type { PresetCard } from './PresetCards';

// How long the welcome takes to ease out after a choice: the same time as its leave motion in welcome.css.
const LEAVE_MILLISECONDS = 200;

type WelcomeProps = {
  presets: readonly PresetCard[];
  findText: FindText;
  choose: (id: string) => void;
  skip: () => void;
};

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The chosen card shows it is picked while the welcome eases out; then the choice is made (09 §11.4).
function useLeave(): {
  chosenId: string | undefined;
  leaveThen: (id: string, act: () => void) => void;
} {
  const [chosenId, setChosenId] = useState<string | undefined>(undefined);
  function leaveThen(id: string, act: () => void): void {
    if (chosenId !== undefined) return;
    if (isMotionReduced()) {
      act();
      return;
    }
    setChosenId(id);
    window.setTimeout(act, LEAVE_MILLISECONDS);
  }
  return { chosenId, leaveThen };
}

type CardProps = { preset: PresetCard; isChosen: boolean; pick: () => void };

// One preset's card: its icon, title and the line about who it is for.
function WelcomeCard({ preset, isChosen, pick }: CardProps): ReactNode {
  return (
    <button type="button" data-chosen={isChosen ? true : undefined} onClick={pick}>
      {isIconName(preset.icon) && (
        <span className="rbs-welcome-icon" aria-hidden="true">
          <Icon name={preset.icon} />
        </span>
      )}
      <span className="rbs-preset-words">
        <span className="rbs-preset-title">{preset.title}</span>
        <span className="rbs-preset-about">{preset.about}</span>
      </span>
    </button>
  );
}

/** The first-run welcome: who is using the app picks a preset, or Skip keeps the default (09 §11.4). */
export function Welcome({ presets, findText, choose, skip }: WelcomeProps): ReactNode {
  const questionId = useId();
  const { chosenId, leaveThen } = useLeave();
  // A banner, not a dialog: it never takes focus from the workspace (09 §10.1).
  return (
    <section
      className="rbs-notice rbs-welcome"
      aria-labelledby={questionId}
      data-leaving={chosenId === undefined ? undefined : true}
    >
      <p id={questionId}>{findText('plugins.welcome')}</p>
      <div className="rbs-welcome-choices">
        {presets.map((preset) => (
          <WelcomeCard
            key={preset.id}
            preset={preset}
            isChosen={preset.id === chosenId}
            pick={() => {
              leaveThen(preset.id, () => {
                choose(preset.id);
              });
            }}
          />
        ))}
        <button
          type="button"
          className="rbs-welcome-skip"
          onClick={() => {
            leaveThen('skip', skip);
          }}
        >
          {findText('plugins.skip')}
        </button>
      </div>
    </section>
  );
}
