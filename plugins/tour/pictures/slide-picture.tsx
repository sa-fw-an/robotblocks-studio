import type { ReactNode } from 'react';
import {
  BlockAndStage,
  BlockMenu,
  BlockSizes,
  DoneStack,
  HelpBubble,
  PaletteBar,
  SelectionBox,
  StartStack,
} from './block-pictures';
import { Globe, ThemeCircle, Trash, Turtle } from './icon-pictures';
import {
  ExampleCards,
  HomeFrame,
  KeyCaps,
  PluginSwitches,
  PresetCards,
  ProjectFile,
  RunBar,
  StageCard,
  WorkspaceMenu,
} from './window-pictures';

type Find = (key: string) => string;

// The block menu's rows, top to bottom: Help, Duplicate, Copy, Delete.
const COPY_ROW = 2;
const DELETE_ROW = 3;

// Each slide's picture by name. All are our own drawings; none come from v3's image files.
const PICTURES = {
  stack: (find: Find) => <StartStack find={find} />,
  turtle: () => <Turtle />,
  play: () => <RunBar lit="play" />,
  stop: () => <RunBar lit="stop" />,
  step: () => <RunBar lit="step" />,
  slow: () => <RunBar lit="slow" />,
  stageFull: () => <StageCard mark="full" />,
  stageHide: () => <StageCard mark="hide" />,
  newProject: () => <ProjectFile mark="new" />,
  openFile: () => <ProjectFile mark="open" />,
  save: () => <ProjectFile mark="save" />,
  examples: () => <ExampleCards />,
  help: (find: Find) => <HelpBubble find={find} />,
  plugins: () => <PluginSwitches />,
  theme: () => <ThemeCircle />,
  wrap: (find: Find) => <BlockAndStage find={find} block="wrap" />,
  trash: () => <Trash />,
  presets: () => <PresetCards />,
  language: () => <Globe />,
  blockMenu: (find: Find) => <BlockMenu find={find} lit={undefined} />,
  delete: (find: Find) => <BlockMenu find={find} lit={DELETE_ROW} />,
  copy: (find: Find) => <BlockMenu find={find} lit={COPY_ROW} />,
  keys: (find: Find) => <KeyCaps find={find} />,
  workspaceMenu: () => <WorkspaceMenu />,
  grid: (find: Find) => <BlockAndStage find={find} block="showGrid" />,
  clear: (find: Find) => <BlockAndStage find={find} block="clear" />,
  home: () => <HomeFrame />,
  blockSize: (find: Find) => <BlockSizes find={find} />,
  select: (find: Find) => <SelectionBox find={find} />,
  palettes: (find: Find) => <PaletteBar find={find} />,
  done: (find: Find) => <DoneStack find={find} />,
};

/** The name of one of the slides' pictures. */
export type PictureName = keyof typeof PICTURES;

/** A slide's picture. It only shows what the words say, so screen readers skip it. */
export function SlidePicture({ name, find }: { name: PictureName; find: Find }): ReactNode {
  return (
    <svg viewBox="0 0 240 140" className="tour-picture-art" aria-hidden="true" focusable="false">
      {PICTURES[name](find)}
    </svg>
  );
}
