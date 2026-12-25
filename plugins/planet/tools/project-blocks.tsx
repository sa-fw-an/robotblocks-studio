import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import { readToken } from '../own-projects';
import { StandInBlocks } from './stand-in-picture';
import type { TaskParts } from './task-parts';
import { topStackOnly } from './top-stack';
import { usePromised } from './use-picture';
import { useSeen } from './use-seen';

/** A project's first blocks. They may come from someone else, so they are shown as an image, which runs nothing. */
export function BlocksImage({ api, project }: { api: PluginApi; project: Project }): ReactNode {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    const shown = topStackOnly(project);
    let drawn = '';
    const draw = () => {
      URL.revokeObjectURL(drawn);
      const svg = api.files.blocksPicture(shown);
      drawn = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setAddress(drawn);
    };
    draw();
    // The app sets the theme's colours on the page's style, so a new theme draws the blocks again.
    const themeWatch = new MutationObserver(draw);
    themeWatch.observe(document.documentElement, { attributeFilter: ['style'] });
    return () => {
      themeWatch.disconnect();
      URL.revokeObjectURL(drawn);
    };
  }, [api, project]);
  return address === undefined ? null : <img src={address} role="presentation" />;
}

/** A moment with no blocks to draw: the blocks icon, as on Home. */
export function NoBlocks(): ReactNode {
  return (
    <span className="planet-picture is-blocks" aria-hidden="true">
      <Icon name="blocks" />
    </span>
  );
}

type BlocksProps = { parts: TaskParts; repoName: string };

// Nothing while it loads. One that can't be read, or has no blocks, shows its stand-in.
function LoadedBlocks({ parts, repoName }: BlocksProps): ReactNode {
  const project = usePromised(
    () => parts.planet.sharedBlocks.read({ ...parts, token: readToken(parts.planet) }, repoName),
    repoName,
  );
  if (project === undefined) return null;
  if (project === null || project.stacks.length === 0) return <StandInBlocks id={repoName} />;
  return <BlocksImage api={parts.api} project={project} />;
}

/** The first blocks of a project on Planet, as the editor draws them, fetched once this comes into view. */
export function ProjectBlocks({ parts, repoName }: BlocksProps): ReactNode {
  const { place, isSeen } = useSeen();
  return (
    <span ref={place} className="planet-picture is-blocks" aria-hidden="true">
      {isSeen && <LoadedBlocks parts={parts} repoName={repoName} />}
    </span>
  );
}
