import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { readCodeMap } from '../code-map';
import type { CodeMap, MapNode } from '../code-map';
import { filterCodeMap } from '../code-map-filter';
import { findLoops } from '../code-map-loops';
import type { Loops } from '../code-map-loops';
import { CodeMapControls } from './code-map-controls';
import { CodeMapPicture, LIST_SEPARATOR, LOOP_MARK } from './code-map-picture';
import { useMapPan, useMapZoom } from './use-map-zoom';

// Says which actions call themselves, with the mark their boxes carry.
function LoopLine({ api, map, loops }: { api: PluginApi; map: CodeMap; loops: Loops }): ReactNode {
  if (loops.size === 0) return null;
  const names = map.nodes.filter(({ top }) => loops.has(top)).map(({ name }) => name);
  return (
    <p className="code-map-loops">
      <span aria-hidden="true">{LOOP_MARK}</span>
      {api.text.find('map.loops').replace('{names}', () => names.join(LIST_SEPARATOR))}
    </p>
  );
}

/** The code map: each stack as a box, with a line to every action it calls by name. A press on a box shows its stack. */
export function CodeMapView({ api }: { api: PluginApi }): ReactNode {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const zoom = useMapZoom(scrollRef);
  const pan = useMapPan(scrollRef);
  const map = readCodeMap(api.program.read(), api.blocks.list());
  if (map.nodes.length === 0) {
    return (
      <div className="rbs-tool-empty">
        <Icon name="code" />
        <p>{api.text.find('noStacks')}</p>
      </div>
    );
  }
  const nameOf = (node: MapNode) =>
    node.name === '' && !node.isAction ? api.text.find('map.start') : node.name;
  const shown = filterCodeMap(map, search, nameOf);
  // Read from the whole map, so a loop is marked even when the filter hides part of it.
  const loops = findLoops(map);
  return (
    <>
      <CodeMapControls {...{ api, search, setSearch, zoom }} />
      <LoopLine api={api} map={map} loops={loops} />
      <div
        ref={scrollRef}
        className="code-map"
        role="group"
        aria-label={api.text.find('map.title')}
        // In the Tab order, so the arrow keys can scroll it.
        tabIndex={0}
        {...pan}
      >
        {shown.nodes.length === 0 ? (
          <p className="code-map-none">{api.text.find('map.noMatches')}</p>
        ) : (
          <CodeMapPicture api={api} map={shown} loops={loops} zoom={zoom.level} />
        )}
      </div>
    </>
  );
}
