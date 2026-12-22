import type { Project, UpgradeStep } from '@rbs/plugin-api';

// Before version 2 an FM synth had no harmonicity slot and always sounded with 3.
const OLD_HARMONICITY = 3;

// A new FM synth starts at 1, so one saved before then is given its old number and sounds the same.
function keepOldHarmonicity(project: Project): void {
  for (const block of Object.values(project.blocks)) {
    if (block.name !== 'timbre.fm-synth') continue;
    block.slots = { ...block.slots, harmonicity: OLD_HARMONICITY };
  }
}

/** Timbre's upgrade steps, each tagged with the version it upgrades to. */
export const upgrades: UpgradeStep[] = [{ to: 2, run: keepOldHarmonicity }];
