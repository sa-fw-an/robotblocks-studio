import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'when-clicked',
  palette: 'sensors',
  shape: 'start',
  trigger: { on: 'sensors.stageClicked' },
});
