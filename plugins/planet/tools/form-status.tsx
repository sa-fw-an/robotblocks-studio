import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

type FormStatusProps = { api: PluginApi; problem: string | null; isSending: boolean };

/** What an account form says at its end: that it is working, or what went wrong. A screen reader hears each change. */
export function FormStatus({ api, problem, isSending }: FormStatusProps): ReactNode {
  return (
    <div role="alert" className="planet-form-status">
      {isSending && <p className="planet-quiet">{api.text.find('done.working')}</p>}
      {problem !== null && <p className="planet-problem">{api.text.find(problem)}</p>}
    </div>
  );
}
