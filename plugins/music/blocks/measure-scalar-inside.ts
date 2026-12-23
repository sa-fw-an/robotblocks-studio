import { defineBlock } from '@rbs/plugin-api';
import { firstTwoPitchesInside } from '../pitches-inside';
import { placeOnScale } from '../scale-places';
import { scaleStepsBetween } from '../scales';

export default defineBlock({
  name: 'measure-scalar-inside',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  mouths: ['do'],
  // Steps of the key's scale from the first pitch inside up to the second, less than 0 going down.
  run(ctx) {
    const { from, to, tuning } = firstTwoPitchesInside(ctx);
    const fromPlace = placeOnScale(from.pitch, tuning) ?? 0;
    return scaleStepsBetween(fromPlace, placeOnScale(to.pitch, tuning) ?? 0, tuning.scale);
  },
});
