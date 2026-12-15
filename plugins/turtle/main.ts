import { definePlugin } from '@rbs/plugin-api';
import forwardBlock from './blocks/forward';
import backBlock from './blocks/back';
import leftBlock from './blocks/left';
import rightBlock from './blocks/right';
import setHeadingBlock from './blocks/set-heading';
import setXyBlock from './blocks/set-xy';
import arcBlock from './blocks/arc';
import bezierBlock from './blocks/bezier';
import controlPoint1Block from './blocks/control-point-1';
import controlPoint2Block from './blocks/control-point-2';
import clearBlock from './blocks/clear';
import wrapBlock from './blocks/wrap';
import xBlock from './blocks/x';
import yBlock from './blocks/y';
import headingBlock from './blocks/heading';
import penUpBlock from './blocks/pen-up';
import penDownBlock from './blocks/pen-down';
import setPenSizeBlock from './blocks/set-pen-size';
import setColorBlock from './blocks/set-color';
import setHueBlock from './blocks/set-hue';
import setShadeBlock from './blocks/set-shade';
import setGreyBlock from './blocks/set-grey';
import setTranslucencyBlock from './blocks/set-translucency';
import fillBlock from './blocks/fill';
import hollowLineBlock from './blocks/hollow-line';
import setFontBlock from './blocks/set-font';
import writeBlock from './blocks/write';
import colorBlock from './blocks/color';
import shadeBlock from './blocks/shade';
import greyBlock from './blocks/grey';
import penColorBlock from './blocks/pen-color';
import penSizeBlock from './blocks/pen-size';
import penRedBlock from './blocks/pen-red';
import penGreenBlock from './blocks/pen-green';
import penBlueBlock from './blocks/pen-blue';
import type { MusicNotesService } from '../music/services';
import colors from './colors';
import memory from './memory';
import { drawNoteSteps } from './note-steps';
import { showPlaying } from './playing-turtle';
import { hideTurtles, showStartingTurtle } from './sprites';
import { showStackOnClick } from './stack-showing';
import { turtleService } from './turtle-service';

// Only `start` gets these back from the services, so they are kept here for `stop`.
let stopHearingNotes: (() => void) | undefined;
let stopHearingNoteTimes: (() => void) | undefined;
let stopHearingClicks: (() => void) | undefined;

export default definePlugin({
  blocks: [
    forwardBlock,
    backBlock,
    leftBlock,
    rightBlock,
    setHeadingBlock,
    setXyBlock,
    arcBlock,
    bezierBlock,
    controlPoint1Block,
    controlPoint2Block,
    clearBlock,
    wrapBlock,
    xBlock,
    yBlock,
    headingBlock,
    penUpBlock,
    penDownBlock,
    setPenSizeBlock,
    setColorBlock,
    setHueBlock,
    setShadeBlock,
    setGreyBlock,
    setTranslucencyBlock,
    fillBlock,
    hollowLineBlock,
    setFontBlock,
    writeBlock,
    colorBlock,
    shadeBlock,
    greyBlock,
    penColorBlock,
    penSizeBlock,
    penRedBlock,
    penGreenBlock,
    penBlueBlock,
  ],
  messages: ['moved'],
  palettes: [
    { name: 'graphics', color: 'graphics', icon: 'curve' },
    { name: 'pen', color: 'pen', icon: 'pen' },
  ],
  colors,
  memory,
  start(api) {
    api.services.provide('turtle', turtleService);
    const notes = api.services.find<MusicNotesService>('music.notes');
    stopHearingNotes = notes?.listen((ctx, start) => {
      showPlaying(api, ctx, start);
    });
    stopHearingNoteTimes = notes?.listenToTimes(drawNoteSteps);
    stopHearingClicks = showStackOnClick(api);
  },
  stop() {
    stopHearingNotes?.();
    stopHearingNotes = undefined;
    stopHearingNoteTimes?.();
    stopHearingNoteTimes = undefined;
    stopHearingClicks?.();
    stopHearingClicks = undefined;
  },
  run: {
    // Play makes fresh shared memory, so every turtle starts again at home; the old ones leave the stage.
    // A headless run has no screen, so it leaves the screen's turtles alone, and an export never depends on the run before.
    reset(api, run) {
      if (!run.isHeadless) hideTurtles(api);
    },
    threadStarted(_api, ctx) {
      showStartingTurtle(ctx);
    },
  },
});
