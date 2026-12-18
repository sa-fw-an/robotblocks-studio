import type { ReactNode } from 'react';
import type { PluginInfo } from '@rbs/plugin-api';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectStorage, ProjectSummary } from '../storage/index';
import { useMyProjects } from '../storage/use-my-projects';
import { EmptyState } from '../window/EmptyState';
import { sayWhenSaved } from './saved-when';

// A card shows the icons of this many of the project's plugins at most.
const MOST_ICONS = 3;

type ProjectCardsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // The plugins that are on, so a card can show the icons of the ones its project uses.
  plugins: readonly PluginInfo[];
  // Called once a project has opened, so Home can close.
  onOpened: () => void;
};

function pluginIcons(project: ProjectSummary, plugins: readonly PluginInfo[]) {
  const used = plugins.filter(
    (info) => project.plugins.includes(info.name) && info.icon !== undefined,
  );
  return used.slice(0, MOST_ICONS).map((info) => pluginIcon(info.icon));
}

type CardProps = {
  project: ProjectSummary;
  findText: FindText;
  plugins: readonly PluginInfo[];
  open: () => void;
};

function ProjectCard({ project, findText, plugins, open }: CardProps): ReactNode {
  const icons = pluginIcons(project, plugins);
  return (
    <li>
      <button type="button" className="rbs-home-project" onClick={open}>
        <span className="rbs-home-project-picture" aria-hidden="true">
          {icons.length === 0 ? (
            <Icon name="blocks" />
          ) : (
            icons.map((icon) => <Icon key={icon} name={icon} />)
          )}
        </span>
        <span className="rbs-home-project-title">
          {project.title === '' ? findText('window.untitled') : project.title}
        </span>
        <span className="rbs-home-meta">{sayWhenSaved(project.modified, findText)}</span>
      </button>
    </li>
  );
}

/** The projects kept in this browser, as cards. The open one is left out: the Continue card is for it. */
export function ProjectCards(props: ProjectCardsProps): ReactNode {
  const { storage, findText } = props;
  const { listed, problemText, attempt } = useMyProjects(props);
  const openId = storage.currentProject().id;
  const others = listed.projects.filter((project) => project.id !== openId);
  function open(project: ProjectSummary): void {
    void attempt(async () => {
      await storage.openProject(project.id);
      props.onOpened();
    });
  }
  return (
    <>
      {problemText !== '' && <p className="rbs-home-problem">{problemText}</p>}
      {others.length === 0 ? (
        <EmptyState icon="folder" words={findText('window.start.noProjects')} />
      ) : (
        <ul className="rbs-home-projects">
          {others.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              findText={findText}
              plugins={props.plugins}
              open={() => {
                open(project);
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}
