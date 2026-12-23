import { LAYOUT_SIZES } from './layout-size';
import type { LayoutSize } from './layout-size';
import { readStageCardMemory, stageCardSetting, storedStageCard } from './stage-card-place';
import type { UserSettings } from './user-settings';

/** Shift Space: the stage fills the screen, or goes back to its window when it already does. */
export function growOrShrinkStage(
  userSettings: Pick<UserSettings, 'read' | 'change'>,
  size: LayoutSize,
): void {
  const setting = stageCardSetting(size);
  const memory = readStageCardMemory(userSettings.read()[setting]);
  const mode = memory.mode === 'full' ? 'card' : 'full';
  void userSettings.change(setting, storedStageCard({ ...memory, mode }));
}

/** Skip to stage: a minimized stage comes back as a window. Any other stays as it is. */
export function showStageCard(
  userSettings: Pick<UserSettings, 'read' | 'change'>,
  size: LayoutSize,
): void {
  const setting = stageCardSetting(size);
  const memory = readStageCardMemory(userSettings.read()[setting]);
  if (memory.mode !== 'minimized') return;
  void userSettings.change(setting, storedStageCard({ ...memory, mode: 'card' }));
}

/** Escape: the stage goes back to its window when it fills the screen. Gives back false when it did not fill it. */
export function leaveFullStage(
  userSettings: Pick<UserSettings, 'read' | 'change'>,
  size: LayoutSize,
): boolean {
  const setting = stageCardSetting(size);
  const memory = readStageCardMemory(userSettings.read()[setting]);
  if (memory.mode !== 'full') return false;
  void userSettings.change(setting, storedStageCard({ ...memory, mode: 'card' }));
  return true;
}

/** The stage goes back to its window in every layout size, as leaving full screen may change the size. */
export function shrinkStageEverywhere(userSettings: Pick<UserSettings, 'read' | 'change'>): void {
  for (const size of LAYOUT_SIZES) leaveFullStage(userSettings, size);
}
