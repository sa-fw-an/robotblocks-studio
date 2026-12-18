import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { findAppIcon } from './app-icon';
import { leaveOnAnyKey } from './keys-that-stay';
import { useLeave } from './use-leave';

// The same times as the leave motion in intro.css: a slow fade like a chapter break, or a short one.
const LEAVE_TIMES = { full: 900, reduced: 150 };

type StillIntroProps = { findText: FindText; finish: () => void };

/** The still intro: a title screen with the app's icon, name and line, when no plugin plays one or it cannot play.
    Skip, Escape, any key or a press fades it out through the page's background, then `finish` runs. */
export function StillIntro({ findText, finish }: StillIntroProps): ReactNode {
  const titleId = useId();
  const screen = useRef<HTMLDivElement>(null);
  const { isLeaving, leaveThen } = useLeave(LEAVE_TIMES);
  const icon = findAppIcon();
  useEffect(() => {
    screen.current?.focus();
  }, []);
  function leave(): void {
    leaveThen(finish);
  }
  return (
    <div
      ref={screen}
      className="rbs-intro"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-leaving={isLeaving ? true : undefined}
      onKeyDown={leaveOnAnyKey(leave)}
      onClick={leave}
    >
      <button type="button" className="rbs-intro-skip">
        {findText('window.start.skipIntro')}
      </button>
      <div className="rbs-intro-title">
        {icon !== undefined && <img src={icon} role="presentation" />}
        <h1 id={titleId}>{findText('window.start.appName')}</h1>
        <p>{findText('window.start.tagline')}</p>
        <p className="rbs-intro-hint">{findText('window.start.anyKey')}</p>
      </div>
    </div>
  );
}
