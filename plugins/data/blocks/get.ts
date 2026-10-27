import { defineBlock } from '@rbs/plugin-api';
import { DICTIONARY_NAME_SLOTS, findDictionary } from '../dictionaries';

export default defineBlock({
  name: 'get',
  palette: 'dictionary',
  shape: 'value',
  gives: 'anything',
  slots: { ...DICTIONARY_NAME_SLOTS, key: { type: 'text', default: 'key' } },
  // A missing dictionary or key gives 0, as v3's get value does, so the thread keeps going.
  run: (ctx, { name, key }) => {
    const dictionary = findDictionary(ctx, name);
    if (dictionary === undefined || !Object.hasOwn(dictionary, key)) return 0;
    return dictionary[key] ?? 0;
  },
});
