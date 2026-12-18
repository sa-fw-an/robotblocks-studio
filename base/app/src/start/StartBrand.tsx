import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { findAppIcon } from './app-icon';

/** The app's icon and name, quietly at the top of the picker and of Home. */
export function StartBrand({ findText }: { findText: FindText }): ReactNode {
  const icon = findAppIcon();
  return (
    <p className="rbs-start-brand">
      {icon !== undefined && <img src={icon} role="presentation" />}
      {findText('window.start.appName')}
    </p>
  );
}
