import { useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { joinMemory, readMemory } from '../planet-memory';
import { findPlanet } from '../planet-state';

/** The Planet tool, from Settings › Tools…: it opens the Planet page and closes its own window.
 * Planet once kept its owner keys in this tool's saved data; they move to Planet's own place, once. */
export function PlanetTool({ api, toolWindow }: ToolProps): ReactNode {
  useEffect(() => {
    const planet = findPlanet(api);
    const older = readMemory(toolWindow.saved);
    if (older.mine.length > 0 || older.remixOf !== null) {
      planet.remember((memory) => joinMemory(memory, older));
      toolWindow.save(null);
    }
    planet.show('explore');
    toolWindow.close();
  }, [api, toolWindow]);
  return null;
}
