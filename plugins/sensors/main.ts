import { definePlugin } from '@rbs/plugin-api';
import whenKeyPressedBlock from './blocks/when-key-pressed';
import whenClickedBlock from './blocks/when-clicked';
import whenTurtleClickedBlock from './blocks/when-turtle-clicked';
import whenCursorOverBlock from './blocks/when-cursor-over';
import whenCursorOutBlock from './blocks/when-cursor-out';
import whenCursorDownBlock from './blocks/when-cursor-down';
import whenCursorUpBlock from './blocks/when-cursor-up';
import keyBlock from './blocks/key';
import keyCodeBlock from './blocks/key-code';
import mouseXBlock from './blocks/mouse-x';
import mouseYBlock from './blocks/mouse-y';
import mouseDownBlock from './blocks/mouse-down';
import timeBlock from './blocks/time';
import pixelColorBlock from './blocks/pixel-color';
import pixelRedBlock from './blocks/pixel-red';
import pixelGreenBlock from './blocks/pixel-green';
import pixelBlueBlock from './blocks/pixel-blue';
import askBlock from './blocks/ask';
import answerBlock from './blocks/answer';
import { AskBox } from './ask-box';
import colors from './colors';
import memory from './memory';
import { listenOutside } from './outside-events';
import { dropQuestions, findSensorState, keepQuestions, startSensorState } from './sensor-state';

// Only `start` gets this back from `listenOutside`, so it is kept here for `stop`.
let stopListening: (() => void) | undefined;

export default definePlugin({
  blocks: [
    whenKeyPressedBlock,
    whenClickedBlock,
    whenTurtleClickedBlock,
    whenCursorOverBlock,
    whenCursorOutBlock,
    whenCursorDownBlock,
    whenCursorUpBlock,
    keyBlock,
    keyCodeBlock,
    mouseXBlock,
    mouseYBlock,
    mouseDownBlock,
    timeBlock,
    pixelColorBlock,
    pixelRedBlock,
    pixelGreenBlock,
    pixelBlueBlock,
    askBlock,
    answerBlock,
  ],
  palettes: [{ name: 'sensors', color: 'sensors', icon: 'cursor', area: 'sensors' }],
  colors,
  memory,
  // Outside triggers keep a run listening until Stop.
  triggers: [
    { name: 'keyPressed', outside: true },
    { name: 'stageClicked', outside: true },
    { name: 'turtleClicked', outside: true },
    { name: 'cursorOver', outside: true },
    { name: 'cursorOut', outside: true },
    { name: 'cursorDown', outside: true },
    { name: 'cursorUp', outside: true },
  ],
  pieces: [
    { name: 'ask', space: 'status.bar', order: 300, label: 'sensors.ask-box.label', view: AskBox },
  ],
  start(api) {
    stopListening = listenOutside(api, startSensorState(api));
  },
  stop() {
    stopListening?.();
    stopListening = undefined;
  },
  run: {
    reset(api, { isNextPass = false }) {
      if (isNextPass) keepQuestions(findSensorState(api));
    },
    stopped(api) {
      dropQuestions(findSensorState(api));
    },
  },
});
