import type { Project, UpgradeStep } from '@rbs/plugin-api';
import info from './plugin';
import { wrapAtEdgesSetting } from './settings';

// Before version 2 a turtle stopped drawing at the edge unless a `wrap` block was used. New projects
// wrap now, so a project saved before then is set to stop at the edge and draws as it always did.
function keepStoppingAtEdges(project: Project): void {
  const owned = project.settings[info.name] ?? {};
  project.settings[info.name] = { ...owned, [wrapAtEdgesSetting.name]: false };
}

/** Turtle's upgrade steps, each tagged with the version it upgrades to. */
export const upgrades: UpgradeStep[] = [{ to: 2, run: keepStoppingAtEdges }];
