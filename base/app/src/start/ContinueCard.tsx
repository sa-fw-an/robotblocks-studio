import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { isBlankProject } from '../storage/blank-project';
import { useProject } from '../window/use-project';
import { sayWhenSaved } from './saved-when';

type ContinueCardProps = {
  project: ProjectSource;
  findText: FindText;
  // The project's blocks as an SVG, drawn by the editor in the theme's colours.
  blocksPicture: () => string;
  continueProject: () => void;
};

// The picture is drawn after the first paint: when the app opens on Home, the theme's colours are
// only on the page by then, and a picture drawn sooner has no colours, so its blocks come out black.
function BlocksPicture({ svg }: { svg: () => string }): ReactNode {
  const [address, setAddress] = useState<string | undefined>();
  useEffect(() => {
    setAddress(`data:image/svg+xml,${encodeURIComponent(svg())}`);
  }, [svg]);
  if (address === undefined) return null;
  return <img src={address} role="presentation" />;
}

// An empty project has no picture worth showing, so its card shows the blocks icon instead.
function ProjectPicture({ hasBlocks, svg }: { hasBlocks: boolean; svg: () => string }): ReactNode {
  if (!hasBlocks) return <Icon name="blocks" />;
  return <BlocksPicture svg={svg} />;
}

/** The last project, open now: a picture of its blocks, its name, when it was saved, and Continue.
    A blank project shows no card: Continue would do just what New project does. */
export function ContinueCard(props: ContinueCardProps): ReactNode {
  const { findText } = props;
  const project = useProject(props.project);
  if (isBlankProject(project)) return null;
  const title = project.title === '' ? findText('window.untitled') : project.title;
  const hasBlocks = Object.keys(project.blocks).length > 0;
  return (
    <button type="button" className="rbs-home-continue" onClick={props.continueProject}>
      <span className="rbs-home-continue-picture" aria-hidden="true">
        <ProjectPicture hasBlocks={hasBlocks} svg={props.blocksPicture} />
      </span>
      <span className="rbs-home-continue-words">
        <span className="rbs-home-label">{findText('window.start.lastProject')}</span>
        <span className="rbs-home-continue-title">{title}</span>
        <span className="rbs-home-meta">{sayWhenSaved(project.modified, findText)}</span>
        <span className="rbs-home-continue-button">{findText('window.start.continue')}</span>
      </span>
    </button>
  );
}
