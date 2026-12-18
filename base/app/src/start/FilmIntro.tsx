import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { IntroDefinition, PluginApi } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { CURTAIN_COLORS } from '../themes/theme';
import { FailureBoundary } from '../window/FailureBoundary';
import { useChapterBreak } from './chapter-break';
import { leaveOnAnyKey } from './keys-that-stay';

type FilmIntroProps = {
  intro: IntroDefinition;
  api: PluginApi;
  findText: FindText;
  // The intro cannot play: the still intro shows instead.
  fail: () => void;
  handOver: () => void;
  finish: () => void;
};

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// A view that throws while drawing counts as an intro that cannot play.
function FailNow({ fail }: { fail: () => void }): ReactNode {
  useEffect(fail, [fail]);
  return null;
}

type PlayingProps = Pick<FilmIntroProps, 'intro' | 'api' | 'findText' | 'fail'> & {
  isStill: boolean;
  end: () => void;
};

// The plugin's view, given the base's Skip button. A view that throws counts as one that cannot play.
function PlayingView({ intro, api, findText, fail, isStill, end }: PlayingProps): ReactNode {
  const View = intro.view;
  // No press of its own: a press anywhere on the intro skips it.
  const skipButton = (
    <button type="button" className="rbs-intro-skip">
      {findText('window.start.skipIntro')}
    </button>
  );
  return (
    <FailureBoundary fallback={() => <FailNow fail={fail} />}>
      <View api={api} isStill={isStill} skipButton={skipButton} end={end} fail={fail} />
    </FailureBoundary>
  );
}

// The curtain covers everything as the intro leaves; after a full film it shows the chapter line.
function Curtain({ line }: { line: string | undefined }): ReactNode {
  return (
    <div className="rbs-intro-curtain" aria-hidden="true">
      {line !== undefined && <p>{line}</p>}
    </div>
  );
}

/** A plugin's intro over the whole window. The base owns leaving: Skip, any key, a press, and the chapter break:
    fade to black, the chapter line, then fade up into the next screen. The view goes once the screen is black. */
export function FilmIntro(props: FilmIntroProps): ReactNode {
  const { intro, findText } = props;
  const screen = useRef<HTMLDivElement>(null);
  const isStill = useRef(isMotionReduced()).current;
  const { phase, chapter, leave } = useChapterBreak(props);
  // The intro takes focus to hear keys, unless the view already gave it to a button of its own, like Continue.
  useEffect(() => {
    if (screen.current?.contains(document.activeElement)) return;
    screen.current?.focus();
  }, []);
  const skip = () => {
    leave(isStill ? 'plain' : 'short');
  };
  const isViewShown = phase !== 'up' || chapter === 'plain';
  return (
    <div
      ref={screen}
      className="rbs-intro-film"
      role="dialog"
      aria-modal="true"
      aria-label={findText('window.start.appName')}
      tabIndex={-1}
      data-phase={phase}
      data-chapter={chapter}
      style={{ background: CURTAIN_COLORS.background, color: CURTAIN_COLORS.words }}
      onKeyDown={leaveOnAnyKey(skip)}
      onClick={skip}
    >
      {isViewShown && (
        <PlayingView
          {...props}
          isStill={isStill}
          end={() => {
            leave(isStill ? 'plain' : 'full');
          }}
        />
      )}
      <Curtain line={chapter === 'full' ? findText(intro.chapterLine) : undefined} />
    </div>
  );
}
