import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SIGN_IN } from '../planet-request';
import { FormStatus } from './form-status';
import type { Planet } from './use-planet';

type FormTask = {
  // What the form says at its end: that it is working, or what went wrong.
  status: ReactNode;
  // Runs the task, and once that went well, closes the form and runs `after`.
  send: (task: () => Promise<string>, after?: () => Promise<string>) => void;
};

/** Runs the task of a form with typed words. The form stays open until the task went well, so the words are kept. */
export function useFormTask(planet: Planet, close: () => void): FormTask {
  const [problem, setProblem] = useState<string | null>(null);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  const send: FormTask['send'] = (task, after) => {
    if (planet.isBusy) return;
    setProblem(null);
    planet.run(async () => {
      const key = await task();
      // To sign in, a dialog opens over the form, and then this runs again.
      if (!isOpen.current || key === SIGN_IN) return key;
      if (!key.startsWith('done.')) {
        setProblem(key);
        return null;
      }
      close();
      return after === undefined ? key : after();
    });
  };
  const status = <FormStatus api={planet.api} problem={problem} isSending={planet.isBusy} />;
  return { status, send };
}
