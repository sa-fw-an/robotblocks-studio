import { definePlugin } from '@rbs/plugin-api';
import setBackgroundBlock from './blocks/set-background';
import showGridBlock from './blocks/show-grid';
import scrollBlock from './blocks/scroll';
import leftBlock from './blocks/left';
import rightBlock from './blocks/right';
import topBlock from './blocks/top';
import bottomBlock from './blocks/bottom';
import widthBlock from './blocks/width';
import heightBlock from './blocks/height';
import fixedColorBlock from './blocks/fixed-color';
import { ClearButton } from './clear-button';
import { setAskingToClear } from './clear-question';
import { ColorPicker } from './color-picker';
import { colorFromText, colorToText } from './color-reading';
import colors from './colors';
import { makePictureService } from './picture-service';
import { backgroundSetting, keepDrawingSetting, readDefaultBackground } from './settings';
import {
  findStage,
  makeRenderedPart,
  startRehearsedPart,
  resetStage,
  restartStage,
  startStage,
} from './stage-booking';
import { dropGrowingLines } from './stage-picture';
import { startGrids } from './stage-grids';
import { startPointer } from './stage-pointer';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';
import { startSprites } from './stage-sprites';
import { StageView } from './stage-view';
import { ViewMenu } from './view-menu';
import { startViewSwitches } from './view-switches';

export default definePlugin({
  blocks: [
    setBackgroundBlock,
    fixedColorBlock,
    showGridBlock,
    scrollBlock,
    leftBlock,
    rightBlock,
    topBlock,
    bottomBlock,
    widthBlock,
    heightBlock,
  ],
  messages: ['cleared', 'drew'],
  palettes: [{ name: 'stage', color: 'stage', icon: 'stage', area: 'media' }],
  colors,
  slotTypes: [
    {
      name: 'color',
      holds: 'stage.color',
      toText: colorToText,
      fromText: colorFromText,
      picker: ColorPicker,
    },
  ],
  pieces: [
    {
      name: 'stage',
      space: 'stage',
      order: 100,
      label: 'stage.title',
      view: StageView,
      aspectRatio: STAGE_WIDTH / STAGE_HEIGHT,
      shownOn: 'stage.drew',
    },
    {
      name: 'view',
      space: 'stage.buttons',
      order: 100,
      label: 'stage.buttons.view',
      view: ViewMenu,
    },
    {
      name: 'clear',
      space: 'stage.buttons',
      order: 200,
      label: 'stage.buttons.clear',
      view: ClearButton,
    },
  ],
  // Alt+E asks first, like the Clear button, since clearing can't be undone.
  shortcuts: [
    {
      name: 'clear',
      keys: 'Alt+E',
      text: 'stage.shortcuts.clear',
      run: (api) => {
        setAskingToClear(api, true);
      },
    },
  ],
  settings: [keepDrawingSetting, backgroundSetting],
  start(api) {
    startStage(api);
    api.services.provide('stage.picture', makePictureService(api));
    startSprites(api);
    startGrids(api);
    startViewSwitches(api);
    startPointer(api, () => readDefaultBackground(api));
  },
  run: {
    reset(api, run) {
      const stage = findStage(api);
      // A headless run has no screen, so it starts its own middle and sprites.
      if (run.isHeadless) stage.rendered = makeRenderedPart();
      else if (run.isNextPass === true) restartStage(api, api.settings.read(keepDrawingSetting));
      else resetStage(stage, api.settings.read(keepDrawingSetting));
    },
    rehearse: startRehearsedPart,
    // Stop shows every booked drawing first, so a growing line has its whole line by now, unless none was booked.
    stopped(api) {
      dropGrowingLines(findStage(api).picture);
    },
  },
});
