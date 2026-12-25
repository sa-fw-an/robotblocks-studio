import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

/** What to do when no note of the project has words. */
export function NoWords({ api }: { api: PluginApi }): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <div className="rbs-tool-empty sing-along-empty">
      <Icon name="lyrics" />
      <p>{find('empty.title')}</p>
      <ol>
        <li>{find('empty.first')}</li>
        <li>{find('empty.second')}</li>
      </ol>
      <p>{find('empty.orExample')}</p>
    </div>
  );
}
