import { useSyncExternalStore } from 'react';
import { readStageCardMemory, stageCardSetting, storedStageCard } from './stage-card-place';
import type { StageCardMemory } from './stage-card-place';
import type { UserSettings } from './user-settings';

/** The stage card's mode and place for this layout size, and a way to change them. Stored per user, not in the project (09 §4.1). */
export function useStageMemory(
  userSettings: UserSettings,
  isTablet: boolean,
): [StageCardMemory, (next: StageCardMemory) => void] {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const setting = stageCardSetting(isTablet);
  const memory = readStageCardMemory(values[setting]);
  function remember(next: StageCardMemory): void {
    void userSettings.change(setting, storedStageCard(next));
  }
  return [memory, remember];
}
