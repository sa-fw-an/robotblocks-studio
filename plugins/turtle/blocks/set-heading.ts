import { defineBlock } from '@rbs/plugin-api';
import { angleSlot } from '../slots';
import { setHeading } from '../turtle-setting';

export default defineBlock({
  name: 'set-heading',
  palette: 'graphics',
  shape: 'command',
  slots: { degrees: angleSlot(0) },
  run(ctx, { degrees }) {
    setHeading(ctx, degrees);
  },
});
