import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ThreadId } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';

/** The CSS colour of each thread's turtle, for the threads that have one. */
export type LineColors = ReadonlyMap<ThreadId, string>;

// The field comes from the turtle plugin, so each part is checked before it is used.
function cssOf(field: PlainValue | undefined, picture: StagePictureService): string | undefined {
  if (!isPlainObject(field)) return undefined;
  const { hue, shade, grey } = field;
  if (typeof hue !== 'number' || typeof shade !== 'number' || typeof grey !== 'number') {
    return undefined;
  }
  return picture.colorToCss({ hue, shade, grey });
}

/** The pen colour now of each running thread's turtle, over the colours known before: a thread that ended keeps its last one. */
export function readLineColors(api: PluginApi, known: LineColors): LineColors {
  const picture = api.services.find<StagePictureService>('stage.picture');
  if (picture === undefined) return known;
  const colors = new Map(known);
  for (const { id, fields } of api.engine.listThreads()) {
    const css = cssOf(fields['turtle.penColor'], picture);
    if (css !== undefined) colors.set(id, css);
  }
  return colors;
}
