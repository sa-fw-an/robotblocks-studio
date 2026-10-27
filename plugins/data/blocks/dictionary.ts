import { defineBlock } from '@rbs/plugin-api';
import { DICTIONARY_NAME_SLOTS, findDictionary } from '../dictionaries';
import { toJsonText } from '../json-text';

export default defineBlock({
  name: 'dictionary',
  palette: 'dictionary',
  shape: 'value',
  gives: 'text',
  slots: DICTIONARY_NAME_SLOTS,
  run: (ctx, { name }) => toJsonText(findDictionary(ctx, name) ?? {}),
});
