import { defineBlock } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from '../actions';

export default defineBlock({
  name: 'action',
  palette: 'action',
  shape: 'start',
  slots: { name: ACTION_NAME_SLOT },
  trigger: 'call',
});
