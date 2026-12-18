import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CustomTemperament, MusicTuningService } from '../music/services';

/** Hear before applying: while it is on, changes are held, and the tool shows and plays them, until Apply or Cancel. */
export function usePreview(api: PluginApi, name: string) {
  const [isOn, setIsOn] = useState(false);
  const [held, setHeld] = useState<CustomTemperament | undefined>(undefined);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  return {
    isOn,
    held,
    turn: (on: boolean) => {
      setIsOn(on);
      setHeld(undefined);
    },
    // Music checks held changes as it would a saved one, so Apply can always save them.
    hold: (custom: CustomTemperament): boolean => {
      if (tuning.customTemperamentChanges(name, custom) === undefined) return false;
      setHeld(custom);
      return true;
    },
    discard: () => {
      setHeld(undefined);
    },
    // Every held change goes into the project at once, so one undo takes them all back.
    apply: () => {
      const changes = held === undefined ? undefined : tuning.customTemperamentChanges(name, held);
      setHeld(undefined);
      if (changes === undefined) return;
      api.program.apply({
        label: 'temperament.steps.applyPreview',
        source: 'tool',
        changes,
        focus: [],
      });
    },
  };
}

/** The preview's held changes and what can be done with them. */
export type Preview = ReturnType<typeof usePreview>;
