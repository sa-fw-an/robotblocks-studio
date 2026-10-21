import { useEffect, useState } from 'react';
import type { AppStorage, SaveState } from '../storage';

/** Whether the open project is stored, as browser storage last said, or undefined before it says anything. */
export function useSaveState(storage: AppStorage): SaveState | undefined {
  const [saveState, setSaveState] = useState<SaveState>();
  useEffect(() => storage.onSaveState(setSaveState), [storage]);
  return saveState;
}
