import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';
import { PrivacyPage } from './PrivacyPage';
import type { PrivacyParts } from './PrivacyPage';
import { WindowDialog } from './WindowDialog';

type AboutPageProps = {
  findText: FindText;
  appVersion: string;
  // True after a visit to the Privacy page, so its button takes the focus again.
  isBack: boolean;
  openPrivacy: () => void;
};

function AboutPage({ findText, appVersion, isBack, openPrivacy }: AboutPageProps): ReactNode {
  const privacyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isBack) privacyButton.current?.focus();
  }, [isBack]);
  return (
    <div className="rbs-about">
      <p className="rbs-about-name">{findText('window.about.name')}</p>
      <p className="rbs-about-version">
        {fillWords(findText('window.about.version'), { version: appVersion })}
      </p>
      <h3>{findText('window.privacy.title')}</h3>
      <button ref={privacyButton} type="button" onClick={openPrivacy}>
        {findText('window.about.readPrivacy')}
      </button>
      <h3>{findText('window.about.licenceTitle')}</h3>
      <p>{findText('window.about.licence')}</p>
      <p>{findText('window.about.licenceMeaning')}</p>
      <h3>{findText('window.about.thanksTitle')}</h3>
      <p>{findText('window.about.builtOn')}</p>
      <p>{findText('window.about.translators')}</p>
    </div>
  );
}

type AboutDialogProps = {
  findText: FindText;
  appVersion: string;
  privacy: PrivacyParts;
  close: () => void;
};

/** About: the app's name and version, what happens to people's data, its licence in plain words, and thanks to the work it is built on. */
export function AboutDialog({ findText, appVersion, privacy, close }: AboutDialogProps): ReactNode {
  const [page, setPage] = useState<'first' | 'privacy' | 'back'>('first');
  return (
    <WindowDialog
      title={findText('window.about.title')}
      closeLabel={findText('window.about.close')}
      close={close}
    >
      {page === 'privacy' ? (
        <PrivacyPage
          findText={findText}
          parts={privacy}
          back={() => {
            setPage('back');
          }}
        />
      ) : (
        <AboutPage
          findText={findText}
          appVersion={appVersion}
          isBack={page === 'back'}
          openPrivacy={() => {
            setPage('privacy');
          }}
        />
      )}
    </WindowDialog>
  );
}
