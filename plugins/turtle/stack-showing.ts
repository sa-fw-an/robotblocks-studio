import type { PluginApi } from '@rbs/plugin-api';
import type { StagePointerService } from '../stage/services';
import { stackOfSprite } from './sprites';

/** While the program is stopped, a click on a turtle shows its stack in the editor. Gives back a function that stops it. */
export function showStackOnClick(api: PluginApi): () => void {
  const pointer = api.services.get<StagePointerService>('stage.pointer');
  return pointer.listen((event) => {
    const stack = stackOfSprite(event.sprite);
    if (event.kind !== 'click' || stack === undefined) return;
    // While a run goes on, the click belongs to the program, for `when turtle clicked` (sensors).
    if (api.engine.status() !== 'stopped') return;
    api.tools.showBlock(stack);
  });
}
