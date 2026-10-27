import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';
import type { EnsembleService } from '../ensemble/services';
import type { StagePointerEvent, StagePointerService } from '../stage/services';
import { keyCodeOf } from './key-codes';
import type { SensorState } from './sensor-state';

// A turtle's sprite id is `turtle.` and its stack's top block id (11 §6.3).
const TURTLE_SPRITE = 'turtle.';

// Which of this plugin's triggers each pointer event on a turtle starts.
const TURTLE_TRIGGERS: Record<StagePointerEvent['kind'], string> = {
  click: 'sensors.turtleClicked',
  down: 'sensors.cursorDown',
  up: 'sensors.cursorUp',
  enterSprite: 'sensors.cursorOver',
  leaveSprite: 'sensors.cursorOut',
};

function readKey(message: SentMessage): string {
  const data = message.data;
  return isPlainObject(data) && typeof data.key === 'string' ? data.key : '';
}

// A turtle goes by its ensemble name, like "Yertle 2", so a Start can say which turtle it means.
// With ensemble off, it is the name slot of its stack's Start block.
function turtleNameOf(api: PluginApi, sprite: string | undefined): string | undefined {
  if (sprite?.startsWith(TURTLE_SPRITE) !== true) return undefined;
  const stack = sprite.slice(TURTLE_SPRITE.length);
  const ensemble = api.services.find<EnsembleService>('ensemble');
  if (ensemble !== undefined) return ensemble.memberName(stack) ?? '';
  const name = api.program.read().blocks[stack]?.slots?.name;
  return typeof name === 'string' ? name : '';
}

function hearPointer(api: PluginApi, event: StagePointerEvent): void {
  if (event.kind === 'click') api.engine.trigger('sensors.stageClicked', {});
  const turtle = turtleNameOf(api, event.sprite);
  if (turtle !== undefined) api.engine.trigger(TURTLE_TRIGGERS[event.kind], { turtle });
}

/** Turns key presses and the pointer on the stage into this plugin's outside triggers (06 §6.1). Gives back a stop. */
export function listenOutside(api: PluginApi, state: SensorState): () => void {
  api.messages.on('app.keyPressed', (message) => {
    const key = readKey(message);
    state.lastKey = key;
    state.keyCode = keyCodeOf(key);
    api.engine.trigger('sensors.keyPressed', { key });
  });
  const pointer = api.services.get<StagePointerService>('stage.pointer');
  return pointer.listen((event) => {
    hearPointer(api, event);
  });
}
