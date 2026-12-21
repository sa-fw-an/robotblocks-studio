import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginInfo, Project } from '@rbs/plugin-api';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectStorage, ProjectSummary } from '../storage/index';
import { isBlankProject } from '../storage/blank-project';
import { useMyProjects } from '../storage/use-my-projects';
import { EmptyState } from '../window/EmptyState';
import { ProjectCardMenu } from './ProjectCardMenu';
import { sayWhenSaved } from './saved-when';
import { useStoredProjects } from './use-stored-projects';

// A card with no picture shows the icons of this many of the project's plugins at most.
const MOST_ICONS = 3;

type ProjectCardsProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // The plugins that are on, so a card with no picture can show the icons of the ones its project uses.
  plugins: readonly PluginInfo[];
  // Draws a project's blocks as an SVG, in the theme's colours.
  blocksPicture: (project: Project) => string;
  // Called once a project has opened, so Home can close.
  onOpened: () => void;
};

function pluginIcons(project: ProjectSummary, plugins: readonly PluginInfo[]) {
  const used = plugins.filter(
    (info) => project.plugins.includes(info.name) && info.icon !== undefined,
  );
  return used.slice(0, MOST_ICONS).map((info) => pluginIcon(info.icon));
}

// Drawn after the first paint, like the Continue card's, so the theme's colours are on the page.
function BlocksPicture({
  project,
  draw,
}: {
  project: Project;
  draw: ProjectCardsProps['blocksPicture'];
}) {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    setAddress(`data:image/svg+xml,${encodeURIComponent(draw(project))}`);
  }, [project, draw]);
  if (address === undefined) return null;
  return <img src={address} role="presentation" />;
}

type PictureProps = Pick<ProjectCardsProps, 'plugins' | 'blocksPicture'> & {
  summary: ProjectSummary;
  stored: Project | undefined;
};

// A project with blocks shows them; one without, or one that can't be read, shows its plugins' icons.
function CardPicture({ summary, stored, plugins, blocksPicture }: PictureProps): ReactNode {
  if (stored !== undefined && stored.stacks.length > 0) {
    return <BlocksPicture project={stored} draw={blocksPicture} />;
  }
  const icons = pluginIcons(summary, plugins);
  if (icons.length === 0) return <Icon name="blocks" />;
  return icons.map((icon) => <Icon key={icon} name={icon} />);
}

type CardProps = Omit<ProjectCardsProps, 'onOpened' | 'announcer'> &
  Pick<PictureProps, 'summary' | 'stored'> & {
    open: () => void;
    attempt: (action: () => Promise<void>) => Promise<void>;
  };

// The card opens the project; its More button is beside it, not in it, so each is its own button.
function ProjectCard(props: CardProps): ReactNode {
  const { summary, findText } = props;
  const title = summary.title === '' ? findText('window.untitled') : summary.title;
  return (
    <li className="rbs-home-project-card">
      <button type="button" className="rbs-home-project" onClick={props.open}>
        <span className="rbs-home-project-picture" aria-hidden="true">
          <CardPicture {...props} />
        </span>
        <span className="rbs-home-project-title">{title}</span>
        <span className="rbs-home-meta">{sayWhenSaved(summary.modified, findText)}</span>
      </button>
      <ProjectCardMenu {...props} project={summary} title={title} />
    </li>
  );
}

// A project read as blank has no card. One with no title waits until it is read, as it may be blank.
// One that can't be read keeps its card, with icons.
function isWorthACard(summary: ProjectSummary, stored: ReadonlyMap<string, Project | undefined>) {
  if (!stored.has(summary.id)) return summary.title !== '';
  const project = stored.get(summary.id);
  return project === undefined || !isBlankProject(project);
}

/** The projects kept in this browser, as cards. The open one is left out: the Continue card is for it.
    So is a blank one, with no title, blocks or files: there is nothing in it to go back to. */
export function ProjectCards(props: ProjectCardsProps): ReactNode {
  const { storage, findText } = props;
  const { listed, problemText, attempt } = useMyProjects(props);
  const stored = useStoredProjects(storage, listed.projects);
  if (stored === undefined) return null;
  const openId = storage.currentProject().id;
  const shown = listed.projects.filter(
    (summary) => summary.id !== openId && isWorthACard(summary, stored),
  );
  function open(summary: ProjectSummary): void {
    void attempt(async () => {
      await storage.openProject(summary.id);
      props.onOpened();
    });
  }
  return (
    <>
      {problemText !== '' && <p className="rbs-home-problem">{problemText}</p>}
      {shown.length === 0 ? (
        <EmptyState icon="folder" words={findText('window.start.noProjects')} />
      ) : (
        <ul className="rbs-home-projects">
          {shown.map((summary) => (
            <ProjectCard
              {...props}
              key={summary.id}
              summary={summary}
              stored={stored.get(summary.id)}
              attempt={attempt}
              open={() => {
                open(summary);
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}
