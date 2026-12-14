import { useId } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import type { Planet } from './use-planet';

type ProjectCardProps = {
  api: PluginApi;
  planet: Planet;
  project: SharedProject;
  askToReport: (project: SharedProject) => void;
};

type CardPictureProps = { thumbnail: string | null; noPicture: string; pictureAlt: string };

function CardPicture({ thumbnail, noPicture, pictureAlt }: CardPictureProps) {
  if (thumbnail === null) return <div className="planet-thumbnail">{noPicture}</div>;
  return <img className="planet-thumbnail" src={thumbnail} alt={pictureAlt} />;
}

function TagList({ tags, label }: { tags: readonly string[]; label: string }) {
  if (tags.length === 0) return null;
  return (
    <ul className="planet-tags" aria-label={label}>
      {tags.map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  );
}

/** One shared project: its picture, words and tags, with Open, Remix and Report. Its buttons name it to a screen reader. */
export function ProjectCard({ api, planet, project, askToReport }: ProjectCardProps): ReactNode {
  const titleId = useId();
  const find = (key: string) => api.text.find(`card.${key}`);
  const actions: Action[] = [
    {
      words: find('open'),
      act: () => {
        planet.open(project);
      },
    },
    {
      words: find('remix'),
      act: () => {
        planet.remix(project);
      },
    },
    {
      words: find('report'),
      act: () => {
        askToReport(project);
      },
    },
  ];
  return (
    <li className="planet-card" aria-labelledby={titleId}>
      <CardPicture
        thumbnail={project.thumbnail}
        noPicture={find('noPicture')}
        pictureAlt={find('pictureAlt').replace('{title}', project.title)}
      />
      <h3 id={titleId}>{project.title}</h3>
      {project.description !== '' && <p>{project.description}</p>}
      <TagList tags={project.tags} label={find('tags')} />
      <p>{find('remixes').replace('{count}', String(project.remixes))}</p>
      <ActionButtons label={project.title} isBusy={planet.isBusy} actions={actions} />
    </li>
  );
}
