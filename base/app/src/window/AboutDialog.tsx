import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';
import { WindowDialog } from './WindowDialog';

type AboutDialogProps = { findText: FindText; appVersion: string; close: () => void };

/** About: the app's name and version, its licence in plain words, and thanks to the work it is built on (09 §11). */
export function AboutDialog({ findText, appVersion, close }: AboutDialogProps): ReactNode {
  return (
    <WindowDialog
      title={findText('window.about.title')}
      closeLabel={findText('window.about.close')}
      close={close}
    >
      <div className="rbs-about">
        <p className="rbs-about-name">{findText('window.about.name')}</p>
        <p className="rbs-about-version">
          {fillWords(findText('window.about.version'), { version: appVersion })}
        </p>
        <h3>{findText('window.about.licenceTitle')}</h3>
        <p>{findText('window.about.licence')}</p>
        <p>{findText('window.about.licenceMeaning')}</p>
        <h3>{findText('window.about.thanksTitle')}</h3>
        <p>{findText('window.about.builtOn')}</p>
        <p>{findText('window.about.translators')}</p>
      </div>
    </WindowDialog>
  );
}
