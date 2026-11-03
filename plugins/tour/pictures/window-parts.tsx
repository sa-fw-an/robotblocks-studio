import type { ReactNode } from 'react';
import { Icon, IconButton, RunButtons } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

// Small copies of the window's parts, built from the window's own pieces and class names, so a picture changes
// whenever the window does. They sit in an inert, hidden part of the page: nothing in them can be pressed.

/** Finds the tour's words by their key. */
export type Find = (key: string) => string;

/** A row of a list or menu in a picture: its icon, and the key of its words under `pictureWords.`. */
export type PictureRow = { icon: IconName; words: string };

const IGNORE = (): void => undefined;

function word(find: Find, key: string): string {
  return find(`pictureWords.${key}`);
}

// The button a slide is about has a ring round it.
function PictureButton(props: { find: Find; icon: IconName; words: string; isLit: boolean }) {
  const button = (
    <IconButton icon={props.icon} label={word(props.find, props.words)} onClick={IGNORE} />
  );
  return props.isLit ? <span className="tour-lit">{button}</span> : button;
}

/** The toolbar's run tray, drawn with the very buttons the toolbar uses (09 §5). */
export function RunTray(props: { find: Find; lit: 'play' | 'stop' | 'step' | 'slow' }): ReactNode {
  const { find } = props;
  const words = {
    play: word(find, 'run.play'),
    stop: word(find, 'run.stop'),
    step: word(find, 'run.step'),
    slow: word(find, 'run.slow'),
    speedTip: word(find, 'run.slow'),
  };
  return (
    <div className="rbs-run tour-run" data-lit={props.lit}>
      <RunButtons
        words={words}
        isSlow={props.lit === 'slow'}
        onPlay={IGNORE}
        onStop={IGNORE}
        onStep={IGNORE}
        onSlowChange={IGNORE}
      />
    </div>
  );
}

/** The stage card: its header with the stage icon, name and buttons, and what the stage shows below. */
export function StageCard(props: {
  find: Find;
  lit?: 'fullScreen' | 'hideStage';
  background: string | undefined;
  children: ReactNode;
}): ReactNode {
  const { find, lit } = props;
  return (
    <div className="tour-stage">
      <div className="rbs-card-header">
        <Icon name="stage" />
        <span className="rbs-card-title">{word(find, 'stage')}</span>
        <div className="rbs-card-buttons">
          <PictureButton
            find={find}
            icon="fullScreen"
            words="fullScreen"
            isLit={lit === 'fullScreen'}
          />
          <PictureButton find={find} icon="hide" words="hideStage" isLit={lit === 'hideStage'} />
        </div>
      </div>
      <div className="tour-stage-view" style={{ background: props.background }}>
        {props.children}
      </div>
    </div>
  );
}

/** The end of the toolbar: the tour's button and Settings, which is lit. */
export function SettingsButtons({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-toolbar-end">
      <IconButton icon="compass" label={find('start')} onClick={IGNORE} />
      <PictureButton find={find} icon="settings" words="settings" isLit />
    </div>
  );
}

function rowClass(row: PictureRow, lit: string | undefined): string | undefined {
  return row.words === lit ? 'tour-lit-row' : undefined;
}

/** Settings' Project list: a bordered list of actions, each with an arrow at its end. */
export function ActionList(props: { find: Find; rows: PictureRow[]; lit: string }): ReactNode {
  return (
    <ul className="rbs-project-actions tour-list">
      {props.rows.map((row) => (
        <li key={row.words}>
          <button type="button" className={rowClass(row, props.lit)}>
            <Icon name={row.icon} />
            {word(props.find, row.words)}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Settings' sections, the lit one chosen, as the side of the Settings screen shows them. */
export function SectionList(props: { find: Find; rows: PictureRow[]; lit: string }): ReactNode {
  return (
    <div className="rbs-settings-group tour-list">
      {props.rows.map((row) => (
        <button key={row.words} type="button" aria-current={row.words === props.lit}>
          <Icon name={row.icon} />
          {word(props.find, row.words)}
        </button>
      ))}
    </div>
  );
}

/** A block's or the workspace's menu, with one row lit, or none. */
export function Menu(props: { find: Find; rows: PictureRow[]; lit?: string }): ReactNode {
  return (
    <div className="rbs-menu tour-menu">
      {props.rows.map((row) => (
        <button key={row.words} type="button" className={rowClass(row, props.lit)}>
          <Icon name={row.icon} />
          {word(props.find, row.words)}
        </button>
      ))}
    </div>
  );
}

const WORKSPACE_BUTTONS: PictureRow[] = [
  { icon: 'select', words: 'select' },
  { icon: 'trash', words: 'trash' },
  { icon: 'home', words: 'home' },
  { icon: 'minus', words: 'zoomOut' },
  { icon: 'plus', words: 'zoomIn' },
];

/** The square buttons in the workspace corner: select, trash, Home, zoom out and zoom in (08 §8). */
export function WorkspaceButtons(props: { find: Find; lit: string }): ReactNode {
  return (
    <div className="rbs-workspace-buttons tour-workspace-buttons">
      {WORKSPACE_BUTTONS.map((button) => (
        <button
          key={button.words}
          type="button"
          className={
            button.words === props.lit ? 'rbs-square-button tour-lit-square' : 'rbs-square-button'
          }
          aria-label={word(props.find, button.words)}
        >
          <Icon name={button.icon} />
        </button>
      ))}
    </div>
  );
}
