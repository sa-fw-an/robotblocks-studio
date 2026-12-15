import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { ProjectPicture, TagList } from './project-picture';
import { sayWhen } from './relative-time';
import { Sheet } from './sheet';
import type { Planet } from './use-planet';

type ViewerProps = {
  planet: Planet;
  project: SharedProject;
  close: () => void;
  askToReport: (project: SharedProject) => void;
};

function Fact({ icon, words }: { icon: IconName; words: string }): ReactNode {
  return (
    <li>
      <Icon name={icon} />
      {words}
    </li>
  );
}

function Facts({ planet, project }: { planet: Planet; project: SharedProject }): ReactNode {
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  return (
    <ul className="planet-facts">
      <Fact
        icon="loop"
        words={planet.api.text.find('card.remixes').replace('{count}', String(project.remixes))}
      />
      <Fact icon="layers" words={find('versions').replace('{count}', String(project.versions))} />
      <Fact
        icon="pen"
        words={find('changed').replace('{when}', sayWhen(planet.api, project.updated))}
      />
    </ul>
  );
}

// Open and Remix close the viewer first, so the app's own "Replace or merge?" shows over the window.
function ViewerActions({ planet, project, close, askToReport }: ViewerProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`card.${key}`);
  const then = (act: () => void) => () => {
    close();
    act();
  };
  const actions: Action[] = [
    {
      words: find('open'),
      icon: 'folder',
      look: 'is-primary',
      act: then(() => {
        planet.open(project);
      }),
    },
    {
      words: find('remix'),
      icon: 'loop',
      act: then(() => {
        planet.remix(project);
      }),
    },
    {
      words: find('report'),
      look: 'is-quiet',
      act: () => {
        askToReport(project);
      },
    },
  ];
  return (
    <ActionButtons
      className="planet-viewer-actions"
      label={project.title}
      actions={actions}
      isBusy={planet.isBusy}
    />
  );
}

/** One shared project up close: a big picture, its words, tags and history, with Open, Remix and Report. */
export function ProjectViewer(props: ViewerProps): ReactNode {
  const { planet, project } = props;
  const find = (key: string) => planet.api.text.find(key);
  const remixedFrom = project.remixedFromTitle;
  return (
    <Sheet
      title={project.title}
      closeLabel={find('viewer.close')}
      close={props.close}
      place="middle"
    >
      <div className="planet-viewer">
        <ProjectPicture
          thumbnail={project.thumbnail}
          alt={find('card.pictureAlt').replace('{title}', project.title)}
          noPicture={find('card.noPicture')}
        />
        <div className="planet-viewer-words">
          {remixedFrom !== null && (
            <p className="planet-remixed">
              <Icon name="loop" />
              {find('card.remixedFrom').replace('{title}', remixedFrom)}
            </p>
          )}
          <p className="planet-viewer-text">
            {project.description === '' ? find('viewer.noDescription') : project.description}
          </p>
          <TagList tags={project.tags} label={find('card.tags')} />
          <Facts planet={planet} project={project} />
          <ViewerActions {...props} />
        </div>
      </div>
    </Sheet>
  );
}
