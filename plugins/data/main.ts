import { definePlugin, downloadFile } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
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
import loadHeapBlock from './blocks/load-heap';
import loadDictionaryBlock from './blocks/load-dictionary';
import loadHeapFromWebBlock from './blocks/load-heap-from-web';
import saveHeapToWebBlock from './blocks/save-heap-to-web';
import colors from './colors';
import { loadDataFiles, readDataFile } from './data-files';
import type { DataFiles } from './data-files';
import { heapOfStack, readHeapEntry } from './heaps';
import memory from './memory';
import type { DataService } from './services';
import { readWebPage, sendToWebPage } from './web-pages';

// The run hooks get the plugin's `api`, so they find the files read for it by it.
const filesOfApi = new WeakMap<PluginApi, DataFiles>();

function findDataFiles(api: PluginApi): DataFiles {
  const files = filesOfApi.get(api);
  if (files === undefined) throw new Error('The data plugin has not started');
  return files;
}

export default definePlugin({
  privacy: 'data.privacy',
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
    loadHeapBlock,
    loadHeapFromWebBlock,
    saveHeapToWebBlock,
    setBlock,
    getBlock,
    dictionaryBlock,
    showDictionaryBlock,
    saveDictionaryBlock,
    setDictionaryBlock,
    loadDictionaryBlock,
  ],
  palettes: [
    { name: 'heap', color: 'heap', icon: 'layers', area: 'number' },
    { name: 'dictionary', color: 'dictionary', icon: 'book', area: 'number' },
  ],
  colors,
  memory,
  start(api) {
    const files: DataFiles = new Map();
    filesOfApi.set(api, files);
    const service: DataService = {
      readHeapEntry: (ctx, stack, index) => readHeapEntry(heapOfStack(ctx, stack), index),
      saveFile(fileName, text) {
        if (api.engine.isRendering() || api.time.isSkipped()) return;
        downloadFile(fileName, text, 'application/json');
      },
      readFile: (file) => readDataFile(files, file),
      readWebPage: (address) => readWebPage(api, address),
      sendToWebPage: (address, text) => sendToWebPage(api, address, text),
    };
    api.services.provide('data', service);
  },
  run: {
    // A headless run reads the files too, so an export loads the same heap.
    async prepare(api) {
      await loadDataFiles(api, findDataFiles(api));
    },
  },
});
