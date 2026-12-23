import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { FindText } from '../find-text';
import { useLayoutSize } from './layout-size';
import type { PhoneView } from './PhoneBar';
import { showStageCard } from './stage-grow';
import type { UserSettings } from './user-settings';

type SkipLinkProps = {
  to: string;
  words: string;
  // Brings the place into view first, when it may be out of sight.
  show?: () => void;
};

// The page's address says which screen shows, so a skip link moves focus itself and leaves the address alone.
function SkipLink({ to, words, show }: SkipLinkProps): ReactNode {
  return (
    <a
      href={`#${to}`}
      onClick={(event) => {
        event.preventDefault();
        // Drawn at once, since a hidden place can't take the focus.
        if (show !== undefined) flushSync(show);
        document.getElementById(to)?.focus();
      }}
    >
      {words}
    </a>
  );
}

type SkipLinksProps = {
  findText: FindText;
  hasStage: boolean;
  userSettings: UserSettings;
  choosePhoneView: (view: PhoneView) => void;
};

/** The links a keyboard reaches first, past the toolbar to the blocks, the stage and the run controls. */
export function SkipLinks(props: SkipLinksProps): ReactNode {
  const { findText, hasStage, userSettings, choosePhoneView } = props;
  const layoutSize = useLayoutSize();
  // The stage may be minimized, or in another tab of a phone.
  const showStage = () => {
    if (layoutSize === 'phone') choosePhoneView('stage');
    else showStageCard(userSettings, layoutSize);
  };
  return (
    <div className="rbs-skip-links">
      <SkipLink to="rbs-workspace" words={findText('window.skipToBlocks')} />
      {hasStage && (
        <SkipLink to="rbs-stage" words={findText('window.skipToStage')} show={showStage} />
      )}
      <SkipLink to="run-controls" words={findText('window.skipToRunControls')} />
    </div>
  );
}
