import './project-cards.css';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginInfo, Project } from '@rbs/plugin-api';
import { Icon, pluginIcon, useSeen } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectStorage, ProjectSummary } from '../storage/index';
import { RecentlyDeleted } from '../storage/recently-deleted';
import { useMyProjects } from '../storage/use-my-projects';
import { EmptyState } from '../window/EmptyState';
import { ListSearch } from '../window/ListSearch';
import { hasSearch } from '../window/word-order';
import { ProjectCardMenu } from './ProjectCardMenu';
import { sayWhenSaved } from './saved-when';
import { useUntitledProjects } from './use-untitled-projects';

// A card with no picture shows the icons of this many of the project's plugins at most.
const MOST_ICONS = 3;

// Up to this many projects are easy to see at a glance; more get a search box beside the heading.
const MOST_WITHOUT_SEARCH = 6;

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

type PictureProps = Pick<ProjectCardsProps, 'storage' | 'plugins' | 'blocksPicture'> & {
  summary: ProjectSummary;
};

// The address of a picture of the project's blocks: undefined while it is read, null when it has none or can't be read.
function useBlocksPicture({ storage, summary, blocksPicture }: PictureProps) {
  const [address, setAddress] = useState<string | null>();
  const { id, modified } = summary;
  useEffect(() => {
    let isCurrent = true;
    void storage.readStoredProject(id).then((project) => {
      if (!isCurrent) return;
      const hasBlocks = project !== undefined && project.stacks.length > 0;
      setAddress(
        hasBlocks ? `data:image/svg+xml,${encodeURIComponent(blocksPicture(project))}` : null,
      );
    });
    return () => {
      isCurrent = false;
    };
  }, [storage, id, modified, blocksPicture]);
  return address;
}

// A project with blocks shows them; one without, or one that can't be read, shows its plugins' icons.
function CardPicture(props: PictureProps): ReactNode {
  const address = useBlocksPicture(props);
  if (address === undefined) return null;
  if (address !== null) return <img src={address} role="presentation" />;
  const icons = pluginIcons(props.summary, props.plugins);
  if (icons.length === 0) return <Icon name="blocks" />;
  return icons.map((icon) => <Icon key={icon} name={icon} />);
}

type CardProps = Omit<ProjectCardsProps, 'onOpened' | 'announcer'> &
  Pick<PictureProps, 'summary'> & {
    open: () => void;
    attempt: (action: () => Promise<void>) => Promise<void>;
  };

// A project with no title shows, and is found by, the word for untitled.
function titleOf(summary: ProjectSummary, findText: FindText): string {
  return summary.title === '' ? findText('window.untitled') : summary.title;
}

// The card opens the project; its More button is beside it, not in it, so each is its own button.
function ProjectCard(props: CardProps): ReactNode {
  const { summary, findText } = props;
  const title = titleOf(summary, findText);
  // The picture is read and drawn only as its card comes near the view.
  const { place, isSeen } = useSeen();
  return (
    <li className="rbs-home-project-card">
      <button type="button" className="rbs-home-project" onClick={props.open}>
        <span ref={place} className="rbs-home-project-picture" aria-hidden="true">
          {isSeen && <CardPicture {...props} />}
        </span>
        <span className="rbs-home-project-title">{title}</span>
        <span className="rbs-home-meta">{sayWhenSaved(summary.modified, findText)}</span>
      </button>
      <ProjectCardMenu {...props} project={summary} title={title} />
    </li>
  );
}

type HeadProps = {
  findText: FindText;
  hasSearchBox: boolean;
  search: string;
  setSearch: (search: string) => void;
};

// The heading, and a search box on the same row once there are many projects.
function ProjectsHead({ findText, hasSearchBox, search, setSearch }: HeadProps): ReactNode {
  return (
    <div className="rbs-home-projects-head">
      <h2>{findText('window.start.myProjects')}</h2>
      {hasSearchBox && (
        <ListSearch
          label={findText('window.start.findProject')}
          search={search}
          setSearch={setSearch}
        />
      )}
    </div>
  );
}

type CardListProps = Omit<CardProps, 'summary' | 'open'> & {
  shown: ProjectSummary[];
  open: (summary: ProjectSummary) => void;
  isSearching: boolean;
};

// The cards, or a line that says there are none yet, or none that match the search.
function CardList({ shown, open, isSearching, ...props }: CardListProps): ReactNode {
  const { findText } = props;
  if (shown.length === 0) {
    const words = isSearching ? 'window.start.noProjectsMatch' : 'window.start.noProjects';
    return <EmptyState icon="folder" words={findText(words)} />;
  }
  return (
    <ul className="rbs-home-projects">
      {shown.map((summary) => (
        <ProjectCard
          {...props}
          key={summary.id}
          summary={summary}
          open={() => {
            open(summary);
          }}
        />
      ))}
    </ul>
  );
}

/** The heading and the projects kept in this browser, as cards. The open one is left out: the Continue card is
    for it. So is a blank one: there is nothing in it to go back to. With no other
    project the cards are left out while the Continue card shows. The deleted projects are folded away at the end. */
export function ProjectCards(props: ProjectCardsProps): ReactNode {
  const { storage, findText } = props;
  const [search, setSearch] = useState('');
  const { listed, problemText, attempt } = useMyProjects(props);
  const isBlank = useUntitledProjects(storage, listed.projects);
  if (isBlank === undefined) return null;
  const openId = storage.currentProject().id;
  // A blank project has no card. One with no title waits until it is read, as it may be blank.
  const worthACard = listed.projects.filter(
    ({ id, title }) => id !== openId && (title !== '' || isBlank.get(id) === false),
  );
  // The only project already has the Continue card, so an empty list under it would look like a loss.
  const hasOnlyTheOpenOne = worthACard.length === 0 && !storage.isCurrentBlank();
  const recentlyDeleted = <RecentlyDeleted {...props} deleted={listed.deleted} attempt={attempt} />;
  if (hasOnlyTheOpenOne && problemText === '') return recentlyDeleted;
  const hasSearchBox = worthACard.length > MOST_WITHOUT_SEARCH;
  const isSearching = hasSearchBox && search.trim() !== '';
  const shown = worthACard.filter(
    (summary) => !isSearching || hasSearch(titleOf(summary, findText), search),
  );
  function open(summary: ProjectSummary): void {
    void attempt(async () => {
      await storage.openProject(summary.id);
      props.onOpened();
    });
  }
  return (
    <>
      <ProjectsHead {...{ findText, hasSearchBox, search, setSearch }} />
      {problemText !== '' && <p className="rbs-home-problem">{problemText}</p>}
      <CardList {...props} {...{ shown, open, isSearching, attempt }} />
      {recentlyDeleted}
    </>
  );
}
