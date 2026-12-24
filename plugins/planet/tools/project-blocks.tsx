import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import { readToken } from '../own-projects';
import type { TaskParts } from './task-parts';
import { usePromised } from './use-picture';

// A stack saved collapsed would show one block and hide the rest, so all are drawn unfolded.
function unfolded(blocks: Project['blocks']): Project['blocks'] {
  const open: Project['blocks'] = {};
  for (const [id, block] of Object.entries(blocks)) open[id] = { ...block, collapsed: false };
  return open;
}

// Only the topmost stack, moved to the picture's corner, so its blocks are big enough to read.
function topStackOnly(project: Project): Project {
  const [top] = [...project.stacks].sort((first, second) => first.y - second.y);
  if (top === undefined) return project;
  return { ...project, blocks: unfolded(project.blocks), stacks: [{ ...top, x: 0, y: 0 }] };
}

// The project comes from someone else, so its drawing is shown as an image, which runs nothing.
function BlocksImage({ api, project }: { api: PluginApi; project: Project }): ReactNode {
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

/** What stands in when there are no blocks to draw: the blocks icon, as on Home. */
export function NoBlocks(): ReactNode {
  return (
    <span className="planet-picture is-blocks" aria-hidden="true">
      <Icon name="blocks" />
    </span>
  );
}

type BlocksProps = { parts: TaskParts; repoName: string };

// Nothing while it loads. One that can't be read, or has no blocks, shows the blocks icon, as on Home.
function LoadedBlocks({ parts, repoName }: BlocksProps): ReactNode {
  const project = usePromised(
    () => parts.planet.sharedBlocks.read({ ...parts, token: readToken(parts.planet) }, repoName),
    repoName,
  );
  if (project === undefined) return null;
  if (project === null || project.stacks.length === 0) return <Icon name="blocks" />;
  return <BlocksImage api={parts.api} project={project} />;
}

// True once the element has come into view, and from then on.
function useSeen() {
  const place = useRef<HTMLSpanElement>(null);
  const [isSeen, setSeen] = useState(false);
  useEffect(() => {
    if (place.current === null) return undefined;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    watch.observe(place.current);
    return () => {
      watch.disconnect();
    };
  }, []);
  return { place, isSeen };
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
