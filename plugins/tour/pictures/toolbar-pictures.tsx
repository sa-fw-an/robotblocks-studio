import type { ReactNode } from 'react';
import { Icon, IconButton, RunButtons } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { IGNORE, Menu, PictureButton, word } from './window-parts';
import type { Find, PictureRow } from './window-parts';

// Pictures of the toolbar: its start with Home and the project's name, the run buttons, its end, and the menus
// its buttons open.

type RunButtonName = 'play' | 'step' | 'slow';

/** The toolbar's run buttons, drawn with the very buttons the toolbar uses, the ones a slide is about lit. */
export function RunButtonsPicture(props: {
  find: Find;
  lit: RunButtonName[];
  isRunning?: boolean;
}): ReactNode {
  const { find, isRunning = false } = props;
  const words = {
    play: word(find, 'run.play'),
    stop: word(find, 'run.stop'),
    step: word(find, 'run.step'),
    slow: word(find, 'run.slow'),
    speedTip: word(find, 'run.slow'),
  };
  return (
    <div className="rbs-run tour-run" data-lit={props.lit.join(' ')}>
      <RunButtons
        words={words}
        canStop={isRunning}
        isSlow={props.lit.includes('slow')}
        onPlay={IGNORE}
        onStop={IGNORE}
        onStep={IGNORE}
        onSlowChange={IGNORE}
        pauseButton={
          <IconButton
            icon="pause"
            label={word(find, 'run.pause')}
            onClick={IGNORE}
            isDisabled={!isRunning}
          />
        }
      />
    </div>
  );
}

/** The run buttons twice, before and during a run, so it shows that Play turns into Stop. */
export function PlayAndStopPicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-play-and-stop">
      <RunButtonsPicture find={find} lit={['play']} />
      <RunButtonsPicture find={find} lit={['play']} isRunning />
    </div>
  );
}

// The app's icon is the one the page gives the browser tab, as the toolbar's Home button shows it.
function HomeButtonPicture({ find }: { find: Find }): ReactNode {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href;
  return (
    <button type="button" className="rbs-home-button" aria-label={word(find, 'home')}>
      {icon === undefined ? <Icon name="home" /> : <img src={icon} role="presentation" />}
    </button>
  );
}

/** The project's name with its arrow and save state under it, as the toolbar shows it. */
function ProjectTitle({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-title">
      <button type="button" className="rbs-title-name">
        <span className="rbs-title-words">{word(find, 'untitled')}</span>
        <Icon name="rollDown" />
      </button>
      <span className="rbs-title-save">{word(find, 'saved')}</span>
    </div>
  );
}

function ToolbarStart({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-toolbar-start">
      <span className="rbs-toolbar-brand">
        <HomeButtonPicture find={find} />
        <ProjectTitle find={find} />
      </span>
      <div className="rbs-undo-redo">
        <PictureButton find={find} icon="undo" words="undo" />
        <PictureButton find={find} icon="redo" words="redo" />
      </div>
    </div>
  );
}

/** The whole toolbar of a narrow window: Home and the project's name, the run buttons, Help, More and Settings. */
export function ToolbarPicture({ find }: { find: Find }): ReactNode {
  return (
    <header className="rbs-toolbar tour-toolbar">
      <ToolbarStart find={find} />
      <RunButtonsPicture find={find} lit={[]} />
      <div className="rbs-toolbar-end">
        <PictureButton find={find} icon="help" words="help" />
        <PictureButton find={find} icon="more" words="more" isLit />
        <PictureButton find={find} icon="settings" words="settings" />
      </div>
    </header>
  );
}

const PROJECT_MENU: { icon: IconName; words: string }[] = [
  { icon: 'download', words: 'projectMenu.save' },
  { icon: 'saveCopy', words: 'projectMenu.saveCopy' },
  { icon: 'open', words: 'projectMenu.open' },
  { icon: 'newFile', words: 'projectMenu.newProject' },
  { icon: 'examples', words: 'projectMenu.examples' },
  { icon: 'bookmark', words: 'projectMenu.savePoints' },
  { icon: 'export', words: 'projectMenu.export' },
];

/** The project menu open under the project's name, each item with its line of help. The name box at its top is left out, for room. */
export function ProjectMenuPicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-project-title">
      <ProjectTitle find={find} />
      <div className="rbs-project-menu tour-project-menu">
        <div className="rbs-project-menu-list">
          {PROJECT_MENU.map((entry) => (
            <button key={entry.words} type="button" className="rbs-project-menu-item">
              <Icon name={entry.icon} />
              <span className="rbs-project-menu-words">
                <span className="rbs-project-menu-name">{word(find, entry.words)}</span>
                <span className="rbs-project-menu-help">{word(find, `${entry.words}Help`)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// The Help button's menu, in its order and with its icons.
const HELP_MENU: PictureRow[] = [
  { icon: 'compass', words: 'takeTour' },
  { icon: 'book', words: 'guide' },
  { icon: 'blocks', words: 'blockHelp' },
  { icon: 'keyboard', words: 'shortcuts' },
  { icon: 'info', words: 'about' },
];

/** The end of the toolbar with the Help button lit and its menu open under it. */
export function HelpMenuPicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-column">
      <div className="rbs-toolbar-end">
        <PictureButton find={find} icon="help" words="help" isLit />
        <PictureButton find={find} icon="settings" words="settings" />
      </div>
      <Menu find={find} rows={HELP_MENU} />
    </div>
  );
}
