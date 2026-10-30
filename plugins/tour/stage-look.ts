import type { PluginApi } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import type { TurtleService } from '../turtle/services';
import type { StageLook } from './pictures/stage-pictures';

/** The first turtle's picture and the stage's background, from the turtle and stage plugins when they are on. */
export function readStageLook(api: PluginApi): StageLook {
  const turtle = api.services.find<TurtleService>('turtle');
  const stage = api.services.find<StagePictureService>('stage.picture');
  return {
    turtlePicture: turtle?.picture(0),
    background: stage?.colorToCss(stage.pictureAfter([]).background),
  };
}
