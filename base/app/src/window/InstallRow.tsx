import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { InstallOffer } from './install-offer';

type InstallRowProps = { installOffer: InstallOffer; findText: FindText };

/** Install app, in Settings › General. It shows only while the browser offers to install, so never in Safari or Firefox, or once installed. */
export function InstallRow({ installOffer, findText }: InstallRowProps): ReactNode {
  const isOffered = useSyncExternalStore(installOffer.subscribe, installOffer.isOffered);
  if (!isOffered) return null;
  return (
    <div className="rbs-setting-row">
      <div className="rbs-setting-words">
        <span className="rbs-setting-help">{findText('window.settings.installHelp')}</span>
      </div>
      <button type="button" className="rbs-install-app" onClick={() => void installOffer.install()}>
        {findText('window.settings.install')}
      </button>
    </div>
  );
}
