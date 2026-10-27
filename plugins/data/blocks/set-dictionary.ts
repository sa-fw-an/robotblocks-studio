import { defineBlock } from '@rbs/plugin-api';
import { DICTIONARY_NAME_SLOTS, replaceDictionary } from '../dictionaries';
import { readDictionaryText } from '../json-text';

export default defineBlock({
  name: 'set-dictionary',
  palette: 'dictionary',
  shape: 'command',
  // JSON text of an object, like the `dictionary` block gives (v3's set dictionary).
  slots: { ...DICTIONARY_NAME_SLOTS, dictionary: { type: 'anything', default: '{"key": 0}' } },
  run(ctx, { name, dictionary }) {
    replaceDictionary(ctx, name, readDictionaryText(ctx, dictionary));
  },
});
