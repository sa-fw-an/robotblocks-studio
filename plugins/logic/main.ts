import { definePlugin } from '@rbs/plugin-api';
import repeatBlock from './blocks/repeat';
import foreverBlock from './blocks/forever';
import ifBlock from './blocks/if';
import ifElseBlock from './blocks/if-else';
import whileBlock from './blocks/while';
import untilBlock from './blocks/until';
import waitUntilBlock from './blocks/wait-until';
import switchBlock from './blocks/switch';
import caseBlock from './blocks/case';
import defaultBlock from './blocks/default';
import stopBlock from './blocks/stop';
import startBlock from './blocks/start';
import actionBlock from './blocks/action';
import doBlock from './blocks/do';
import calcBlock from './blocks/calc';
import inputBlock from './blocks/input';
import returnBlock from './blocks/return';
import whenIReceiveBlock from './blocks/when-i-receive';
import broadcastBlock from './blocks/broadcast';
import broadcastAndWaitBlock from './blocks/broadcast-and-wait';
import listenBlock from './blocks/listen';
import setBlock from './blocks/set';
import getBlock from './blocks/get';
import changeByBlock from './blocks/change-by';
import plusBlock from './blocks/plus';
import minusBlock from './blocks/minus';
import timesBlock from './blocks/times';
import divideBlock from './blocks/divide';
import modBlock from './blocks/mod';
import powerBlock from './blocks/power';
import sqrtBlock from './blocks/sqrt';
import absBlock from './blocks/abs';
import negativeBlock from './blocks/negative';
import roundDownBlock from './blocks/round-down';
import roundBlock from './blocks/round';
import roundUpBlock from './blocks/round-up';
import randomBlock from './blocks/random';
import oneOfBlock from './blocks/one-of';
import distanceBlock from './blocks/distance';
import keepBetweenBlock from './blocks/keep-between';
import blendBlock from './blocks/blend';
import rescaleBlock from './blocks/rescale';
import gcdBlock from './blocks/gcd';
import lcmBlock from './blocks/lcm';
import sinBlock from './blocks/sin';
import cosBlock from './blocks/cos';
import tanBlock from './blocks/tan';
import asinBlock from './blocks/asin';
import acosBlock from './blocks/acos';
import atanBlock from './blocks/atan';
import toDegreesBlock from './blocks/to-degrees';
import toRadiansBlock from './blocks/to-radians';
import piBlock from './blocks/pi';
import eBlock from './blocks/e';
import andBlock from './blocks/and';
import orBlock from './blocks/or';
import notBlock from './blocks/not';
import xorBlock from './blocks/xor';
import equalBlock from './blocks/equal';
import notEqualBlock from './blocks/not-equal';
import lessBlock from './blocks/less';
import moreBlock from './blocks/more';
import atMostBlock from './blocks/at-most';
import atLeastBlock from './blocks/at-least';
import yesNoBlock from './blocks/yes-no';
import numberBlock from './blocks/number';
import fractionBlock from './blocks/fraction';
import textBlock from './blocks/text';
import waitBlock from './blocks/wait';
import printBlock from './blocks/print';
import commentBlock from './blocks/comment';
import breakpointBlock from './blocks/breakpoint';
import asFractionBlock from './blocks/as-fraction';
import toLetterBlock from './blocks/to-letter';
import { makeActionsService } from './action-names';
import { listActionTemplates } from './action-templates';
import colors from './colors';
import { adjustIncoming } from './incoming';
import memory from './memory';
import { findPrintedLine, startPrintedLine } from './printed-line';
import { PrintedStatus } from './printed-status';
import type { LogicService, ValueText } from './services';
import { valueToText } from './values';
import { LOGIC_TEMPLATES } from './templates';

export default definePlugin({
  blocks: [
    repeatBlock,
    foreverBlock,
    ifBlock,
    ifElseBlock,
    whileBlock,
    untilBlock,
    waitUntilBlock,
    switchBlock,
    caseBlock,
    defaultBlock,
    stopBlock,
    startBlock,
    actionBlock,
    doBlock,
    calcBlock,
    inputBlock,
    returnBlock,
    whenIReceiveBlock,
    broadcastBlock,
    broadcastAndWaitBlock,
    listenBlock,
    setBlock,
    getBlock,
    changeByBlock,
    plusBlock,
    minusBlock,
    timesBlock,
    divideBlock,
    modBlock,
    powerBlock,
    sqrtBlock,
    absBlock,
    negativeBlock,
    roundDownBlock,
    roundBlock,
    roundUpBlock,
    randomBlock,
    oneOfBlock,
    distanceBlock,
    keepBetweenBlock,
    blendBlock,
    rescaleBlock,
    gcdBlock,
    lcmBlock,
    sinBlock,
    cosBlock,
    tanBlock,
    asinBlock,
    acosBlock,
    atanBlock,
    toDegreesBlock,
    toRadiansBlock,
    piBlock,
    eBlock,
    andBlock,
    orBlock,
    notBlock,
    xorBlock,
    equalBlock,
    notEqualBlock,
    lessBlock,
    moreBlock,
    atMostBlock,
    atLeastBlock,
    yesNoBlock,
    numberBlock,
    fractionBlock,
    textBlock,
    waitBlock,
    printBlock,
    commentBlock,
    breakpointBlock,
    asFractionBlock,
    toLetterBlock,
  ],
  palettes: [
    { name: 'flow', color: 'flow', icon: 'loop', area: 'flow' },
    { name: 'action', color: 'action', icon: 'bolt', area: 'action' },
    { name: 'boxes', color: 'boxes', icon: 'box', area: 'action' },
    { name: 'number', color: 'number', icon: 'hash', area: 'number' },
    { name: 'boolean', color: 'boolean', icon: 'toggle', area: 'number' },
    { name: 'extras', color: 'extras', icon: 'puzzle', area: 'number' },
  ],
  templates: LOGIC_TEMPLATES,
  projectTemplates: listActionTemplates,
  colors,
  memory,
  messages: ['printed', 'passStarted', 'loopEnded'],
  triggers: [{ name: 'broadcast' }],
  adjustIncoming,
  pieces: [
    {
      name: 'printed',
      space: 'status.bar',
      order: 400,
      label: 'logic.printed',
      view: PrintedStatus,
    },
  ],
  start(api) {
    startPrintedLine(api);
    let pluginValueText: ValueText | undefined;
    const service: LogicService = {
      print(ctx, text) {
        ctx.sendFrom(api, 'logic.printed', { text, thread: ctx.thread.id });
      },
      addValueText(toText) {
        pluginValueText = toText;
      },
      printedText(ctx, value) {
        return pluginValueText?.(ctx, value) ?? valueToText(value);
      },
    };
    api.services.provide('logic', service);
    api.services.provide('logic.actions', makeActionsService(api));
  },
  run: {
    // Each Play starts with an empty line, so old output is never mistaken for new.
    // A headless run, like an export, has no screen, so it leaves the line alone.
    reset(api, run) {
      if (!run.isHeadless) findPrintedLine(api).show('');
    },
  },
});
