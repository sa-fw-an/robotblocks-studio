import { useId } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { PresetCard } from './PresetCards';

type WelcomeProps = {
  presets: readonly PresetCard[];
  findText: FindText;
  choose: (id: string) => void;
  skip: () => void;
};

/** The first-run welcome: who is using the app picks a preset, or Skip keeps the default (09 §11.4). */
export function Welcome({ presets, findText, choose, skip }: WelcomeProps): ReactNode {
  const questionId = useId();
  // A banner, not a dialog: it never takes focus from the workspace (09 §10.1).
  return (
    <section className="rbs-notice rbs-welcome" aria-labelledby={questionId}>
      <p id={questionId}>{findText('plugins.welcome')}</p>
      <div className="rbs-welcome-choices">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => {
              choose(preset.id);
            }}
          >
            <span className="rbs-preset-title">{preset.title}</span>
            <span className="rbs-preset-about">{preset.about}</span>
          </button>
        ))}
        <button type="button" onClick={skip}>
          {findText('plugins.skip')}
        </button>
      </div>
    </section>
  );
}
