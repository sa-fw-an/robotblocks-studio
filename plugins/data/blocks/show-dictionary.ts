import { defineBlock } from '@rbs/plugin-api';
import type { LogicService } from '../../logic/services';
import { DICTIONARY_NAME_SLOTS, findDictionary } from '../dictionaries';
import { toJsonText } from '../json-text';

export default defineBlock({
  name: 'show-dictionary',
  palette: 'dictionary',
  shape: 'command',
  slots: DICTIONARY_NAME_SLOTS,
  run(ctx, { name }) {
    const text = toJsonText(findDictionary(ctx, name) ?? {});
    ctx.service<LogicService>('logic').print(ctx, text);
  },
});
