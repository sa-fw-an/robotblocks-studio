import './home-button.css';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { findAppIcon } from './app-icon';

/** The app's icon at the start of the toolbar, which opens Home. */
export function HomeButton({
  findText,
  openHome,
}: {
  findText: FindText;
  openHome: () => void;
}): ReactNode {
  const icon = findAppIcon();
  const label = findText('window.start.home');
  return (
    <button
      type="button"
      className="rbs-home-button"
      aria-label={label}
      data-tip={label}
      onClick={openHome}
    >
      {icon === undefined ? <Icon name="home" /> : <img src={icon} role="presentation" />}
    </button>
  );
}
