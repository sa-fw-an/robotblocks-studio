import { defineBlock } from '@rbs/plugin-api';
import { DICTIONARY_NAME_SLOTS, findDictionary } from '../dictionaries';
import { toJsonText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'save-dictionary',
  palette: 'dictionary',
  shape: 'command',
  slots: {
    ...DICTIONARY_NAME_SLOTS,
    file: { type: 'text', default: 'dictionary.json', rules: { notEmpty: true } },
  },
  run(ctx, { name, file }) {
    const text = toJsonText(findDictionary(ctx, name) ?? {});
    ctx.service<DataService>('data').saveFile(file, text);
  },
});
