import { useEffect, useId } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { SharedProject } from '../read-projects';
import { MakerLine } from './project-card';
import { ProjectBlocks } from './project-blocks';
import { ProjectPicture, TagList } from './project-picture';
import { sayWhen } from './relative-time';
import { useTakeFocus } from './take-focus';
import { trapTab } from './trap-tab';
import type { Planet } from './use-planet';
import { useProjectPicture } from './use-picture';
import { ViewerActions } from './viewer-actions';

type ViewerProps = {
  planet: Planet;
  project: SharedProject;
  // The playlist's projects, when it was opened from one, and how to show another of them.
  among: readonly SharedProject[];
  showOther: (project: SharedProject) => void;
  close: () => void;
  askToReport: () => void;
  addToPlaylist: () => void;
  showMaker: (username: string) => void;
};

// Escape closes the viewer only: not the Planet page under it, and not the program.
function pressViewerKey(event: KeyboardEvent<HTMLElement>, close: () => void): void {
  trapTab(event);
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

function ViewerFacts({ planet, project }: Pick<ViewerProps, 'planet' | 'project'>): ReactNode {
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  return (
    <p className="planet-facts">
      <span>{find('downloads').replace('{count}', String(project.downloads))}</span>
      <span>{find('changed').replace('{when}', sayWhen(planet.api, project.updated))}</span>
    </p>
  );
}

function ViewerWords(props: ViewerProps & { titleId: string }): ReactNode {
  const { planet, project, titleId } = props;
  const find = (key: string) => planet.api.text.find(key);
  return (
    <div className="planet-viewer-words">
      <h2 id={titleId}>{project.title}</h2>
      <p className="planet-by">
        <MakerLine planet={planet} project={project} showMaker={props.showMaker} />
      </p>
      <p className="planet-viewer-text">
        {project.description === '' ? find('viewer.noDescription') : project.description}
      </p>
      <TagList tags={project.tags} label={find('viewer.tags')} />
      <ViewerFacts planet={planet} project={project} />
      <ViewerActions
        planet={planet}
        project={project}
        close={props.close}
        askToReport={props.askToReport}
        addToPlaylist={props.addToPlaylist}
      />
      <p role="status" className="planet-status">
        {planet.message}
      </p>
      <p className="planet-quiet">{find('viewer.remixNote')}</p>
    </div>
  );
}

// The way through a playlist: the project before, where this one is, and the next one.
function ViewerSteps({ planet, project, among, showOther }: ViewerProps): ReactNode {
  const at = among.findIndex((each) => each.repoName === project.repoName);
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  const step = (to: SharedProject | undefined) => () => {
    planet.hush();
    if (to !== undefined) showOther(to);
  };
  return (
    <div className="planet-viewer-steps">
      <button
        type="button"
        className="planet-button"
        disabled={at <= 0}
        onClick={step(among[at - 1])}
      >
        <Icon name="previous" />
        <span>{find('previous')}</span>
      </button>
      <span role="status">
        {find('step')
          .replace('{number}', String(at + 1))
          .replace('{count}', String(among.length))}
      </span>
      <button
        type="button"
        className="planet-button"
        disabled={at === among.length - 1}
        onClick={step(among[at + 1])}
      >
        <span>{find('next')}</span>
        <Icon name="next" />
      </button>
    </div>
  );
}

// At a playlist's last project Next can't be pressed any more, and with the focus nowhere, Escape would do nothing.
function useViewerFocus(repoName: string) {
  const view = useTakeFocus();
  useEffect(() => {
    if (document.activeElement?.matches('body, :disabled') === true) view.current?.focus();
  }, [view, repoName]);
  return view;
}

/** One shared project up close, over Explore: a big picture, its words, tags and facts, with Remix as the main action. */
export function ProjectViewer(props: ViewerProps): ReactNode {
  const { planet, project, close } = props;
  const titleId = useId();
  const view = useViewerFocus(project.repoName);
  const picture = useProjectPicture(planet.parts, project.repoName, project.hasThumbnail);
  const find = (key: string) => planet.api.text.find(key);
  const isInPlaylist = props.among.length > 0;
  return (
    <section
      ref={view}
      className="planet-viewer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        pressViewerKey(event, close);
      }}
    >
      <div className="planet-viewer-bar">
        <button type="button" className="planet-button is-quiet" onClick={close}>
          <Icon name="previous" />
          {find(isInPlaylist ? 'viewer.backToPlaylist' : 'viewer.back')}
        </button>
        {props.among.length > 1 && <ViewerSteps {...props} />}
      </div>
      {/* Another project starts afresh, at its top and with its own likes. */}
      <div key={project.repoName} className="planet-viewer-body">
        <ProjectPicture
          src={picture}
          alt={find('card.pictureAlt').replace('{title}', () => project.title)}
        >
          <ProjectBlocks parts={planet.parts} repoName={project.repoName} />
        </ProjectPicture>
        <ViewerWords {...props} titleId={titleId} />
      </div>
    </section>
  );
}
