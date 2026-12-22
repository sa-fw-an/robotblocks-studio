import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { NO_PLUGGED_VALUES, workOutPlugged } from '../plugged-values';
import type { PluggedValues } from '../plugged-values';

/** What the blocks plugged into the timbres give, worked out again after each change to the project. */
export function usePluggedValues(api: PluginApi): PluggedValues {
  const [values, setValues] = useState(NO_PLUGGED_VALUES);
  useEffect(() => {
    let isOpen = true;
    const workOut = (): void => {
      void workOutPlugged(api).then((workedOut) => {
        if (isOpen) setValues(workedOut);
      });
    };
    workOut();
    const stopListening = api.messages.on('program.changed', workOut);
    return () => {
      isOpen = false;
      stopListening();
    };
  }, [api]);
  return values;
}
