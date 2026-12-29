import { definePlugin } from '@rbs/plugin-api';
import nameBlock from './blocks/name';
import setNameBlock from './blocks/set-name';
import threadCountBlock from './blocks/thread-count';
import nthThreadBlock from './blocks/nth-thread';
import threadExistsBlock from './blocks/thread-exists';
import asThreadBlock from './blocks/as-thread';
import newThreadBlock from './blocks/new-thread';
import startThreadBlock from './blocks/start-thread';
import stopThreadBlock from './blocks/stop-thread';
import syncBlock from './blocks/sync';
import threadXBlock from './blocks/thread-x';
import threadYBlock from './blocks/thread-y';
import threadHeadingBlock from './blocks/thread-heading';
import threadColorBlock from './blocks/thread-color';
import setThreadXyBlock from './blocks/set-thread-xy';
import setThreadColorBlock from './blocks/set-thread-color';
import threadHeapBlock from './blocks/thread-heap';
import threadPitchBlock from './blocks/thread-pitch';
import threadNotesPlayedBlock from './blocks/thread-notes-played';
import threadNoteValueBlock from './blocks/thread-note-value';
import colors from './colors';
import { forgetLiveNames, startLiveNames } from './live-names';
import memory from './memory';

export default definePlugin({
  blocks: [
    nameBlock,
    setNameBlock,
    threadCountBlock,
    nthThreadBlock,
    threadExistsBlock,
    asThreadBlock,
    newThreadBlock,
    startThreadBlock,
    stopThreadBlock,
    syncBlock,
    threadXBlock,
    threadYBlock,
    threadHeadingBlock,
    threadColorBlock,
    setThreadXyBlock,
    setThreadColorBlock,
    threadHeapBlock,
    threadPitchBlock,
    threadNotesPlayedBlock,
    threadNoteValueBlock,
  ],
  palettes: [{ name: 'ensemble', color: 'ensemble', icon: 'people', area: 'mice' }],
  colors,
  memory,
  messages: ['renamed'],
  start: startLiveNames,
  run: {
    reset(_api, run) {
      if (!run.isHeadless) forgetLiveNames();
    },
  },
});
