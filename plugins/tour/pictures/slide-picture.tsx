import type { ReactNode } from 'react';
import { BlockSizes, OneBlock, SelectionBox, StartStack, forwardBlock } from './block-pictures';
import {
  ClearAndStage,
  GridAndStage,
  StackAndStage,
  StageWithTurtle,
  WrapAndStage,
} from './stage-pictures';
import type { StageLook } from './stage-pictures';
import { Menu, RunTray, WorkspaceButtons } from './window-parts';
import type { PictureRow } from './window-parts';
import {
  KeyCaps,
  PaletteBar,
  PresetCards,
  ProjectActions,
  SettingsSection,
} from './window-pictures';
import './tour-pictures.css';

type Find = (key: string) => string;

/** What a slide's picture is drawn from: the tour's words and what other plugins give it. */
export type PictureParts = { find: Find; look: StageLook };

// The block menu's rows, as the block editor lists them (08 §10).
const BLOCK_MENU: PictureRow[] = [
  { icon: 'help', words: 'help' },
  { icon: 'duplicate', words: 'duplicate' },
  { icon: 'copy', words: 'copy' },
  { icon: 'trash', words: 'delete' },
];

const WORKSPACE_MENU: PictureRow[] = [
  { icon: 'paste', words: 'paste' },
  { icon: 'tidy', words: 'tidyUp' },
  { icon: 'home', words: 'home' },
];

function BlockMenu({ find, lit }: { find: Find; lit?: string }): ReactNode {
  return (
    <div className="tour-row">
      <OneBlock {...forwardBlock(find)} />
      <Menu find={find} rows={BLOCK_MENU} lit={lit} />
    </div>
  );
}

function WorkspaceMenu({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-workspace">
      <span className="rbs-workspace-grid" />
      <Menu find={find} rows={WORKSPACE_MENU} />
    </div>
  );
}

function Corner({ find, lit }: { find: Find; lit: string }): ReactNode {
  return (
    <div className="tour-workspace">
      <span className="rbs-workspace-grid" />
      <WorkspaceButtons find={find} lit={lit} />
    </div>
  );
}

// Each slide's picture by name. Each is built from the window's own parts; none come from v3's image files.
const PICTURES = {
  stack: ({ find }: PictureParts) => <StartStack find={find} />,
  turtle: ({ find, look }: PictureParts) => <StageWithTurtle find={find} look={look} mark="none" />,
  play: ({ find }: PictureParts) => <RunTray find={find} lit="play" />,
  stop: ({ find }: PictureParts) => <RunTray find={find} lit="stop" />,
  step: ({ find }: PictureParts) => <RunTray find={find} lit="step" />,
  slow: ({ find }: PictureParts) => <RunTray find={find} lit="slow" />,
  stageFull: ({ find, look }: PictureParts) => (
    <StageWithTurtle find={find} look={look} mark="none" lit="fullScreen" />
  ),
  stageHide: ({ find, look }: PictureParts) => (
    <StageWithTurtle find={find} look={look} mark="none" lit="hideStage" />
  ),
  newProject: ({ find }: PictureParts) => <ProjectActions find={find} lit="newProject" />,
  openFile: ({ find }: PictureParts) => <ProjectActions find={find} lit="myProjects" />,
  save: ({ find }: PictureParts) => <ProjectActions find={find} lit="saveToFile" />,
  examples: ({ find }: PictureParts) => <ProjectActions find={find} lit="examples" />,
  help: ({ find }: PictureParts) => <BlockMenu find={find} lit="help" />,
  plugins: ({ find }: PictureParts) => <ProjectActions find={find} lit="plugins" />,
  theme: ({ find }: PictureParts) => <SettingsSection find={find} lit="look" />,
  wrap: (parts: PictureParts) => <WrapAndStage {...parts} />,
  trash: ({ find }: PictureParts) => <Corner find={find} lit="trash" />,
  presets: ({ find }: PictureParts) => <PresetCards find={find} />,
  language: ({ find }: PictureParts) => <SettingsSection find={find} lit="general" />,
  blockMenu: ({ find }: PictureParts) => <BlockMenu find={find} />,
  delete: ({ find }: PictureParts) => <BlockMenu find={find} lit="delete" />,
  copy: ({ find }: PictureParts) => <BlockMenu find={find} lit="copy" />,
  keys: ({ find }: PictureParts) => <KeyCaps find={find} />,
  workspaceMenu: ({ find }: PictureParts) => <WorkspaceMenu find={find} />,
  grid: (parts: PictureParts) => <GridAndStage {...parts} />,
  clear: (parts: PictureParts) => <ClearAndStage {...parts} />,
  home: ({ find }: PictureParts) => <Corner find={find} lit="home" />,
  hidePalettes: ({ find }: PictureParts) => <PaletteBar find={find} isHideLit />,
  blockSize: ({ find }: PictureParts) => <BlockSizes find={find} />,
  select: ({ find }: PictureParts) => <SelectionBox find={find} />,
  palettes: ({ find }: PictureParts) => <PaletteBar find={find} isHideLit={false} />,
  done: (parts: PictureParts) => <StackAndStage {...parts} />,
};

/** The name of one of the slides' pictures. */
export type PictureName = keyof typeof PICTURES;

/** A slide's picture. It only shows what the words say, so screen readers skip it and nothing in it can be pressed. */
export function SlidePicture({
  name,
  parts,
}: {
  name: PictureName;
  parts: PictureParts;
}): ReactNode {
  return (
    <div className="tour-picture-art" aria-hidden="true" inert>
      {PICTURES[name](parts)}
    </div>
  );
}
