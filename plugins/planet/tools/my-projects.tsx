import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MyProject } from '../planet-memory';
import { ActionButtons } from './action-buttons';
import type { Planet } from './use-planet';

type MyProjectsProps = {
  api: PluginApi;
  planet: Planet;
  askToUpdate: (mine: MyProject) => void;
  askToDelete: (mine: MyProject) => void;
};

/** The projects this browser published: open one, update it with the open project, or delete it. */
export function MyProjects({ api, planet, askToUpdate, askToDelete }: MyProjectsProps): ReactNode {
  const find = (key: string) => api.text.find(`mineList.${key}`);
  if (planet.memory.mine.length === 0) return <p>{find('empty')}</p>;
  return (
    <ul className="planet-mine">
      {planet.memory.mine.map((mine) => (
        <li key={mine.id}>
          <span>{mine.title}</span>
          <ActionButtons
            label={mine.title}
            isBusy={planet.isBusy}
            actions={[
              {
                words: find('open'),
                act: () => {
                  planet.open(mine);
                },
              },
              {
                words: find('update'),
                act: () => {
                  askToUpdate(mine);
                },
              },
              {
                words: find('delete'),
                act: () => {
                  askToDelete(mine);
                },
              },
            ]}
          />
        </li>
      ))}
    </ul>
  );
}
