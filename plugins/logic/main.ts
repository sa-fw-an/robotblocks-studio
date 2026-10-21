import { definePlugin } from '@rbs/plugin-api';
import repeatBlock from './blocks/repeat';
import foreverBlock from './blocks/forever';
import ifBlock from './blocks/if';
import ifElseBlock from './blocks/if-else';
import whileBlock from './blocks/while';
import untilBlock from './blocks/until';
import waitUntilBlock from './blocks/wait-until';
import stopBlock from './blocks/stop';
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
import randomBlock from './blocks/random';
import oneOfBlock from './blocks/one-of';
import distanceBlock from './blocks/distance';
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
import waitBlock from './blocks/wait';
import printBlock from './blocks/print';
import commentBlock from './blocks/comment';
import breakpointBlock from './blocks/breakpoint';

export default definePlugin({
  blocks: [
    repeatBlock,
    foreverBlock,
    ifBlock,
    ifElseBlock,
    whileBlock,
    untilBlock,
    waitUntilBlock,
    stopBlock,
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
    randomBlock,
    oneOfBlock,
    distanceBlock,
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
    waitBlock,
    printBlock,
    commentBlock,
    breakpointBlock,
  ],
  messages: ['printed'],
});
