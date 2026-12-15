import type { Project, UpgradeStep } from '@rbs/plugin-api';

const FILE_BLOCKS = ['media.image', 'media.play-sound-file'];

// Version 1's image and play-sound-file started with an empty text, which isn't a file slot's
// value. Version 2 starts them with `{ asset: '' }`, so an old empty slot opens with no problem.
function upgradeEmptyFiles(project: Project): void {
  for (const block of Object.values(project.blocks)) {
    if (!FILE_BLOCKS.includes(block.name) || block.slots?.file !== '') continue;
    block.slots.file = { asset: '' };
  }
}

/** Media's upgrade steps, each tagged with the version it upgrades to. */
export const upgrades: UpgradeStep[] = [{ to: 2, run: upgradeEmptyFiles }];
