import type { ReactNode } from 'react';
import { StartStack } from './block-pictures';
import { AskPicture, SidePanelPicture, ToolsPicture } from './panel-pictures';
import { RoomPicture } from './room-picture';
import { StackAndStage, StageAndTray, StageButtons, StageWithTurtle } from './stage-pictures';
import type { StageLook } from './stage-pictures';
import { HomePicture, OneHomeTile, PickerCards } from './start-pictures';
import {
  HelpMenuPicture,
  ProjectMenuPicture,
  RunButtonsPicture,
  ToolbarPicture,
} from './toolbar-pictures';
import { BlockMenu, KeyCaps, SettingsPicture, WorkspacePicture } from './window-pictures';
import type { Find } from './window-parts';
import './tour-pictures.css';
import './tour-window-pictures.css';

/** What a slide's picture is drawn from: the tour's words and what other plugins give it. */
export type PictureParts = { find: Find; look: StageLook };

// Each slide's picture by name. Each is built from the window's own parts, not from image files.
const PICTURES = {
  stack: ({ find }: PictureParts) => <StartStack find={find} />,
  turtle: ({ find, look }: PictureParts) => <StageWithTurtle find={find} look={look} mark="none" />,
  picker: ({ find }: PictureParts) => <PickerCards find={find} />,
  home: ({ find }: PictureParts) => <HomePicture find={find} />,
  toolbar: ({ find }: PictureParts) => <ToolbarPicture find={find} />,
  projectMenu: ({ find }: PictureParts) => <ProjectMenuPicture find={find} />,
  palettes: ({ find }: PictureParts) => <SidePanelPicture find={find} />,
  blockMenu: ({ find }: PictureParts) => <BlockMenu find={find} />,
  delete: ({ find }: PictureParts) => <BlockMenu find={find} lit="delete" />,
  workspace: ({ find }: PictureParts) => <WorkspacePicture find={find} />,
  play: ({ find }: PictureParts) => <RunButtonsPicture find={find} lit={['play', 'stop']} />,
  step: ({ find }: PictureParts) => <RunButtonsPicture find={find} lit={['step', 'slow']} />,
  stage: (parts: PictureParts) => <StageAndTray {...parts} />,
  stageButtons: (parts: PictureParts) => <StageButtons {...parts} />,
  tools: ({ find }: PictureParts) => <ToolsPicture find={find} />,
  ask: ({ find }: PictureParts) => <AskPicture find={find} />,
  planet: ({ find }: PictureParts) => <OneHomeTile find={find} icon="globe" words="planet" />,
  room: ({ find }: PictureParts) => <RoomPicture find={find} />,
  lessons: ({ find }: PictureParts) => <OneHomeTile find={find} icon="compass" words="lessons" />,
  settings: ({ find }: PictureParts) => <SettingsPicture find={find} />,
  help: ({ find }: PictureParts) => <HelpMenuPicture find={find} />,
  keys: ({ find }: PictureParts) => <KeyCaps find={find} />,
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
