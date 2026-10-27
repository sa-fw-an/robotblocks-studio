import { defineBlock } from '@rbs/plugin-api';
import { checkKey, DICTIONARY_NAME_SLOTS, dictionaryFor } from '../dictionaries';

export default defineBlock({
  name: 'set',
  palette: 'dictionary',
  shape: 'command',
  slots: {
    ...DICTIONARY_NAME_SLOTS,
    key: { type: 'text', default: 'key' },
    value: { type: 'anything', default: 0 },
  },
  run(ctx, { name, key, value }) {
    checkKey(ctx, key);
    dictionaryFor(ctx, name)[key] = value;
  },
});
