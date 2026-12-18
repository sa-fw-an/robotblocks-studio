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
