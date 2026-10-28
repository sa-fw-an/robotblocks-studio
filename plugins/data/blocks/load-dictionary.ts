import { defineBlock } from '@rbs/plugin-api';
import { DICTIONARY_NAME_SLOTS, replaceDictionary } from '../dictionaries';
import { readDictionaryText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'load-dictionary',
  palette: 'dictionary',
  shape: 'command',
  // A JSON or text file added to the project, holding an object like {"key": 0} (v3's load dictionary).
  slots: { ...DICTIONARY_NAME_SLOTS, file: { type: 'file', default: { asset: '' } } },
  run(ctx, { name, file }) {
    const text = ctx.service<DataService>('data').readFile(file);
    if (text === undefined) return ctx.fail('missingFile');
    replaceDictionary(ctx, name, readDictionaryText(ctx, text));
  },
});
