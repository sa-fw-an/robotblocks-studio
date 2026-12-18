import { useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { findPlanet } from '../planet-state';

/** The Planet tool, from the tools list: it opens the Planet page and closes its own window. */
export function PlanetTool({ api, toolWindow }: ToolProps): ReactNode {
  useEffect(() => {
    findPlanet(api).show('explore');
    toolWindow.close();
  }, [api, toolWindow]);
  return null;
}
