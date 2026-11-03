import { defineBlock } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from '../actions';

export default defineBlock({
  name: 'action',
  palette: 'action',
  shape: 'start',
  // An action named jump; a do jump block runs it.
  example: {
    name: 'logic.action',
    slots: { name: 'jump' },
    inside: { do: [{ name: 'logic.print', slots: { value: 'jump!' } }] },
  },
  slots: { name: ACTION_NAME_SLOT },
  trigger: 'call',
});
