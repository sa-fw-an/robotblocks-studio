import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { changeMine, findTracked } from './planet-memory';
import type { PlanetState } from './planet-state';

/** The version a waiting moment became once it was sent, null when the server did not say, or the moment itself. */
export function placeNow(planet: PlanetState, here: string | null): string | null {
  if (here === null) return null;
  const sent = planet.sentDrafts.get(here);
  return sent === undefined ? here : sent;
}

function moveWithWork(api: PluginApi, planet: PlanetState): void {
  const open = api.program.read();
  const target = findTracked(planet.readMemory(), open.id);
  if (target === undefined) return;
  const place = planet.places.find(open);
  if (place === undefined) return;
  const here = placeNow(planet, place.here);
  if (here === target.here) return;
  planet.remember((memory) => changeMine(memory, target.repoName, (mine) => ({ ...mine, here })));
}

/** Undo and Redo can cross a Go back or a save, so "You are here" moves with the work. */
export function followUndo(api: PluginApi, planet: PlanetState): void {
  api.messages.on('program.changed', ({ data }) => {
    if (!isPlainObject(data)) return;
    if (data.source === 'undo' || data.source === 'redo') moveWithWork(api, planet);
  });
  // Undo can't go back past the opening of a project.
  api.messages.on('program.opened', () => {
    planet.places.forgetAll();
  });
}
