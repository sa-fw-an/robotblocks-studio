import type { PluginApi } from '@rbs/plugin-api';
import type { StagePoint, StagePointerService, StageSpritesService } from '../stage/services';
import { stackOfSprite, turtleSpriteOf } from './sprites';
import { HOME_PLACE, makeDropStep, makeForgetStep, readStartPlaces } from './start-places';
import type { StartPlaces } from './start-places';

// A turtle left on the stage from a run of a deleted stack has no stack to keep its place for.
function saveDroppedPlace(api: PluginApi, sprite: string, at: StagePoint): void {
  const stack = stackOfSprite(sprite);
  const project = api.program.read();
  if (stack === undefined || project.blocks[stack] === undefined) return;
  api.program.apply(makeDropStep(project, stack, at));
}

/** While the program is stopped, lets the user drag a turtle to another place on the stage, saved as its start place. Gives back a function that stops it. */
export function letTurtlesBeDragged(api: PluginApi): () => void {
  const pointer = api.services.get<StagePointerService>('stage.pointer');
  return pointer.letDrag(
    (sprite) => stackOfSprite(sprite) !== undefined && api.engine.status() === 'stopped',
    (sprite, at) => {
      saveDroppedPlace(api, sprite, at);
    },
  );
}

function changedStacks(before: StartPlaces, after: StartPlaces): string[] {
  const stacks = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...stacks].filter((stack) => {
    const [old, now] = [before[stack], after[stack]];
    return old?.x !== now?.x || old?.y !== now?.y;
  });
}

/** While stopped, a turtle whose start place an edit changed, like an undone drag, moves there on the stage at once. */
export function followStartPlaces(api: PluginApi): void {
  // Undefined until the first change after a project opens: then nothing on the stage came from a start place.
  let known: StartPlaces | undefined;
  api.messages.on('program.opened', () => {
    known = undefined;
  });
  api.messages.on('program.changed', () => {
    const now = readStartPlaces(api.program.read());
    const before = known ?? now;
    known = now;
    if (api.engine.status() !== 'stopped') return;
    for (const stack of changedStacks(before, now)) {
      const { x, y } = now[stack] ?? HOME_PLACE;
      api.services
        .get<StageSpritesService>('stage.sprites')
        .placeNow(turtleSpriteOf(stack), { x, y });
    }
  });
}

/** The stage's Clear sends every turtle home, as one edit step, so the next Play starts them at the centre. */
export function forgetPlacesOnClear(api: PluginApi): void {
  api.messages.on('stage.cleared', () => {
    const step = makeForgetStep(api.program.read());
    if (step !== undefined) api.program.apply(step);
  });
}
