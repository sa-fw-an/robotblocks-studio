import { definePlugin } from '@rbs/plugin-api';
import pushBlock from './blocks/push';
import popBlock from './blocks/pop';
import indexBlock from './blocks/index';
import setEntryBlock from './blocks/set-entry';
import lengthBlock from './blocks/length';
import isEmptyBlock from './blocks/is-empty';
import emptyBlock from './blocks/empty';
import reverseBlock from './blocks/reverse';
import heapBlock from './blocks/heap';
import showHeapBlock from './blocks/show-heap';
import saveHeapBlock from './blocks/save-heap';
import setHeapBlock from './blocks/set-heap';
import setBlock from './blocks/set';
import getBlock from './blocks/get';
import dictionaryBlock from './blocks/dictionary';
import showDictionaryBlock from './blocks/show-dictionary';
import saveDictionaryBlock from './blocks/save-dictionary';
import setDictionaryBlock from './blocks/set-dictionary';
import colors from './colors';
import { heapOfStack, readHeapEntry } from './heaps';
import memory from './memory';
import { downloadText } from './save-file';
import type { DataService } from './services';

export default definePlugin({
  blocks: [
    pushBlock,
    popBlock,
    indexBlock,
    setEntryBlock,
    lengthBlock,
    isEmptyBlock,
    emptyBlock,
    reverseBlock,
    heapBlock,
    showHeapBlock,
    saveHeapBlock,
    setHeapBlock,
    setBlock,
    getBlock,
    dictionaryBlock,
    showDictionaryBlock,
    saveDictionaryBlock,
    setDictionaryBlock,
  ],
  palettes: [
    { name: 'heap', color: 'heap' },
    { name: 'dictionary', color: 'dictionary' },
  ],
  colors,
  memory,
  start(api) {
    const service: DataService = {
      readHeapEntry: (ctx, stack, index) => readHeapEntry(heapOfStack(ctx, stack), index),
      saveFile(fileName, text) {
        if (!api.engine.isRendering()) downloadText(fileName, text);
      },
    };
    api.services.provide('data', service);
  },
});
