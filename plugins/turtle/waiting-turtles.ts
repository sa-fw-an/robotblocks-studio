import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import type { StageService } from '../stage/services';
import { TURTLE_START_BLOCK, showTurtleAt, shownTurtles, turtleSpriteOf } from './sprites';
import { startPlaceOf } from './start-places';
import { makeTurtleAtHome } from './turtles';

// Due at once: before the first run the run clock can still be a little under 0.
const BEFORE_ANY_RUN = -Infinity;

function startStacksOf(project: Project): BlockId[] {
  const tops = project.stacks.map(({ top }) => top);
  return tops.filter((top) => project.blocks[top]?.name === TURTLE_START_BLOCK);
}

function hideDeletedTurtles(stage: StageService, project: Project): void {
  const shown = shownTurtles(stage);
  for (const stack of [...shown]) {
    if (project.blocks[stack] !== undefined) continue;
    stage.hideSprite(BEFORE_ANY_RUN, turtleSpriteOf(stack));
    shown.delete(stack);
  }
}

// A turtle already on the stage stays where its last run left it.
function showWaitingTurtles(stage: StageService, project: Project): void {
  for (const [number, stack] of startStacksOf(project).entries()) {
    if (shownTurtles(stage).has(stack)) continue;
    const turtle = { ...makeTurtleAtHome(stack, number), ...startPlaceOf(project, stack) };
    showTurtleAt(stage, turtle, BEFORE_ANY_RUN, turtle);
  }
}

/** While stopped, the turtle of each `start` stack waits on the stage at its start place, even before the first Play. */
export function keepWaitingTurtles(api: PluginApi): void {
  const stage = api.services.get<StageService>('stage');
  const update = () => {
    if (api.engine.status() !== 'stopped') return;
    const project = api.program.read();
    hideDeletedTurtles(stage, project);
    showWaitingTurtles(stage, project);
  };
  api.messages.on('program.changed', update);
  // The stage has just taken every sprite off itself for these two.
  for (const message of ['program.opened', 'stage.cleared']) {
    api.messages.on(message, () => {
      shownTurtles(stage).clear();
      update();
    });
  }
}
