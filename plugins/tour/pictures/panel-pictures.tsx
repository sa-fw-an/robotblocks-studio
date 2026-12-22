import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolChoices, ToolStatusLine } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { OneBlock, forwardBlock } from './block-pictures';
import { CardHeaderPicture, IGNORE, PictureButton, blockColors, word } from './window-parts';
import type { Find } from './window-parts';

// Pictures of the rail, the side panel and the tool windows.

type Palette = { name: string; colorName: string; icon: IconName };

// Two plugins' palettes, as the rail groups them; Graphics is the one shown in the side panel.
const GRAPHICS: Palette = { name: 'graphics', colorName: 'turtle.graphics', icon: 'curve' };
const RAIL_GROUPS: Palette[][] = [
  [
    { name: 'flow', colorName: 'logic.flow', icon: 'loop' },
    { name: 'action', colorName: 'logic.action', icon: 'bolt' },
  ],
  [GRAPHICS],
];

// A palette's icon on a tile in its colour, as the rail and the side panel show it.
function PaletteTile({ palette }: { palette: Palette }): ReactNode {
  const { fill, stroke } = blockColors(palette.colorName);
  return (
    <span
      className="rbs-palette-tile"
      style={{ background: fill, borderColor: stroke, color: 'var(--block-text)' }}
    >
      <Icon name={palette.icon} />
    </span>
  );
}

function RailButton(props: { icon: ReactNode; words: string; isCurrent?: boolean }): ReactNode {
  return (
    <button type="button" className="rbs-rail-item" aria-current={props.isCurrent}>
      {props.icon}
      <span className="rbs-rail-words">{props.words}</span>
    </button>
  );
}

/** The rail: a button for each palette in its colour, grouped by plugin, then Tools and Add at its foot. */
function Rail({ find, view }: { find: Find; view: 'blocks' | 'tools' }): ReactNode {
  return (
    <nav className="rbs-rail tour-rail">
      <div className="rbs-rail-palettes">
        {RAIL_GROUPS.map((group) => (
          <div key={group[0]?.name} className="rbs-rail-group">
            {group.map((palette) => (
              <RailButton
                key={palette.name}
                icon={<PaletteTile palette={palette} />}
                words={word(find, palette.name)}
                isCurrent={view === 'blocks' && palette.name === 'graphics'}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="rbs-rail-views">
        <RailButton
          icon={<Icon name="toolGrid" />}
          words={word(find, 'tools')}
          isCurrent={view === 'tools'}
        />
        <RailButton icon={<Icon name="plus" />} words={word(find, 'add')} />
      </div>
    </nav>
  );
}

/** The rail and the side panel showing the Graphics palette, with a block dragged out onto the workspace. */
export function RailAndPanel({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row tour-window-edge">
      <Rail find={find} view="blocks" />
      <div className="tour-panel">
        <CardHeaderPicture icon="palettes" title={word(find, 'blocks')}>
          <PictureButton find={find} icon="hide" words="hidePanel" isLit />
        </CardHeaderPicture>
        <span className="tour-palette-row">
          <PaletteTile palette={GRAPHICS} />
          {word(find, 'graphics')}
        </span>
        <div className="tour-panel-blocks">
          <OneBlock {...forwardBlock(find)} />
        </div>
      </div>
      <OneBlock {...forwardBlock(find)} />
    </div>
  );
}

// Two of the Make music group's tools, with their icons and colours.
const MUSIC_TOOLS: { name: string; icon: IconName; colorName: string }[] = [
  { name: 'phraseMaker', icon: 'grid', colorName: 'music.pitch' },
  { name: 'rhythmMaker', icon: 'ruler', colorName: 'drums.drum' },
];

function ToolsList({ find }: { find: Find }): ReactNode {
  return (
    <section className="rbs-tools-group tour-tools-list">
      <h3 className="rbs-tool-heading rbs-tools-group-title">{word(find, 'makeMusic')}</h3>
      <ul className="rbs-tools-group-list">
        {MUSIC_TOOLS.map((tool) => (
          <li key={tool.name}>
            <button type="button" className="rbs-tools-row">
              <span className="rbs-tools-tile" style={{ color: blockColors(tool.colorName).fill }}>
                <Icon name={tool.icon} />
              </span>
              <span className="rbs-tools-row-title">{word(find, tool.name)}</span>
              <span className="rbs-tools-row-description">{word(find, `${tool.name}About`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type HeaderProps = {
  find: Find;
  icon: IconName;
  colorName?: string;
  titleWords: string;
  lineWords: string;
  children: ReactNode;
};

/** A tool window's title bar: its tile, title and one line, and its buttons. */
function ToolHeaderPicture(props: HeaderProps): ReactNode {
  const colors = props.colorName === undefined ? undefined : blockColors(props.colorName);
  const style = colors && { background: colors.fill, borderColor: colors.stroke };
  return (
    <div className="rbs-tool-header">
      <span
        className="rbs-tool-tile"
        data-colored={colors !== undefined || undefined}
        style={style}
      >
        <Icon name={props.icon} />
      </span>
      <div className="rbs-tool-names">
        <p className="rbs-tool-title">{word(props.find, props.titleWords)}</p>
        <p className="rbs-tool-line">{word(props.find, props.lineWords)}</p>
      </div>
      <div className="rbs-tool-buttons">{props.children}</div>
    </div>
  );
}

/** The Phrase maker's floating window, laid out by the tool recipe: action bar, work, status line. */
function ToolWindow({ find }: { find: Find }): ReactNode {
  const play = { name: 'play', label: word(find, 'run.play'), icon: 'play' as const, act: IGNORE };
  const save = { name: 'save', label: word(find, 'saveAsAction'), act: IGNORE };
  return (
    <div className="rbs-tool-window tour-window">
      <ToolHeaderPicture
        find={find}
        icon="grid"
        colorName="music.pitch"
        titleWords="phraseMaker"
        lineWords="phraseMakerAbout"
      >
        <PictureButton find={find} icon="minimize" words="toolWindow.minimize" />
        <PictureButton find={find} icon="maximize" words="toolWindow.maximize" />
        <PictureButton find={find} icon="dockIn" words="toolWindow.dock" />
        <PictureButton find={find} icon="close" words="toolWindow.close" />
      </ToolHeaderPicture>
      <div className="rbs-tool-body tour-window-body">
        <ToolActions main={play} others={[save]} />
        <span className="tour-tool-work" />
        <ToolStatusLine words={word(find, 'toolStatus')} />
      </div>
    </div>
  );
}

/** The tools list, open from the rail, and a tool's window. */
export function ToolsPicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-row tour-small">
      <ToolsList find={find} />
      <ToolWindow find={find} />
    </div>
  );
}

const ASK_MODES = ['helper', 'tuneMaker', 'reflection'];

/** Ask, docked beside the blocks, with its three modes and the Helper chosen. */
export function AskPicture({ find }: { find: Find }): ReactNode {
  const choices = ASK_MODES.map((mode) => ({ value: mode, label: word(find, mode) }));
  return (
    <div className="rbs-tool-window tour-window tour-ask">
      <ToolHeaderPicture find={find} icon="chat" titleWords="ask" lineWords="askAbout">
        <PictureButton find={find} icon="popOut" words="toolWindow.undock" />
        <PictureButton find={find} icon="close" words="toolWindow.close" />
      </ToolHeaderPicture>
      <div className="rbs-tool-body tour-window-body">
        <ToolChoices
          label={word(find, 'askModes')}
          choices={choices}
          chosen="helper"
          onChoose={IGNORE}
        />
        <span className="tour-tool-work" />
        <ToolStatusLine words={word(find, 'askStatus')} />
      </div>
    </div>
  );
}
