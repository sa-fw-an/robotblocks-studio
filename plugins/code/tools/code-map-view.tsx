import { useId } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { readCodeMap } from '../code-map';
import type { CodeMap } from '../code-map';
import { layOutCodeMap } from '../code-map-layout';
import type { MapBox } from '../code-map-layout';

// Sizes in the map's own units; the map scales to the window and scrolls when it is big.
const BOX_WIDTH = 132;
const BOX_HEIGHT = 36;
const COLUMN_GAP = 24;
const LAYER_GAP = 64;
const EDGE = 12;
const LONGEST_NAME = 16;

function boxX(box: MapBox): number {
  return EDGE + box.spot.place * (BOX_WIDTH + COLUMN_GAP);
}

function boxY(box: MapBox): number {
  return EDGE + box.spot.layer * (BOX_HEIGHT + LAYER_GAP);
}

function shortName(name: string): string {
  return name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME - 1)}…` : name;
}

function boxWords(api: PluginApi, box: MapBox): string {
  if (box.top === undefined) return api.text.find('map.missing').replace('{name}', box.name);
  if (!box.isAction) return box.name === '' ? api.text.find('map.start') : box.name;
  return api.text.find('map.action').replace('{name}', box.name);
}

type BoxProps = { api: PluginApi; box: MapBox; isDynamic: boolean };

// A stack's box is a button that shows its top block; a missing action is a dashed box with nothing to show.
function MapBoxShape({ api, box, isDynamic }: BoxProps): ReactNode {
  const words = boxWords(api, box);
  const { top } = box;
  const kind = top === undefined ? 'missing' : box.isAction ? 'action' : 'start';
  return (
    <g
      className="code-map-box"
      data-kind={kind}
      role={top === undefined ? 'img' : 'button'}
      tabIndex={top === undefined ? undefined : 0}
      aria-label={isDynamic ? `${words}. ${api.text.find('map.dynamic')}` : words}
      onClick={() => {
        if (top !== undefined) api.tools.showBlock(top);
      }}
      onKeyDown={(event) => {
        if (top !== undefined && (event.key === 'Enter' || event.key === ' '))
          api.tools.showBlock(top);
      }}
    >
      <title>{words}</title>
      <rect x={boxX(box)} y={boxY(box)} width={BOX_WIDTH} height={BOX_HEIGHT} rx={6} />
      <text
        x={boxX(box) + BOX_WIDTH / 2}
        y={boxY(box) + BOX_HEIGHT / 2}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {shortName(box.name === '' ? words : box.name)}
        {isDynamic ? ' ?' : ''}
      </text>
    </g>
  );
}

// A line from the bottom of the caller to the top of the action; an action that calls itself gets a loop at its side.
function CallLine({ from, to, arrow }: { from: MapBox; to: MapBox; arrow: string }): ReactNode {
  if (from === to) {
    const x = boxX(from) + BOX_WIDTH;
    const y = boxY(from);
    const loop = `M${x} ${y + 10} c 28 -14 28 30 0 16`;
    return <path className="code-map-line" d={loop} markerEnd={`url(#${arrow})`} />;
  }
  const startX = boxX(from) + BOX_WIDTH / 2;
  const endX = boxX(to) + BOX_WIDTH / 2;
  const startY = boxY(from) + BOX_HEIGHT;
  const endY = boxY(to);
  const path = `M${startX} ${startY} C ${startX} ${startY + 30}, ${endX} ${endY - 30}, ${endX} ${endY}`;
  return <path className="code-map-line" d={path} markerEnd={`url(#${arrow})`} />;
}

function mapSize(boxes: readonly MapBox[]): { width: number; height: number } {
  const places = Math.max(1, ...boxes.map((box) => box.spot.place + 1));
  const layers = Math.max(1, ...boxes.map((box) => box.spot.layer + 1));
  return {
    width: 2 * EDGE + places * BOX_WIDTH + (places - 1) * COLUMN_GAP + 30,
    height: 2 * EDGE + layers * BOX_HEIGHT + (layers - 1) * LAYER_GAP,
  };
}

function findBox(
  boxes: readonly MapBox[],
  top: string | undefined,
  name: string,
): MapBox | undefined {
  return boxes.find((box) => (top === undefined ? box.key === `missing:${name}` : box.top === top));
}

function CallLines({ boxes, map, arrow }: { boxes: MapBox[]; map: CodeMap; arrow: string }) {
  return map.calls.map((call, index) => {
    const from = findBox(boxes, call.from, call.name);
    const to = findBox(boxes, call.to, call.name);
    if (from === undefined || to === undefined) return null;
    return <CallLine key={index} from={from} to={to} arrow={arrow} />;
  });
}

function MapPicture({ api, map }: { api: PluginApi; map: CodeMap }): ReactNode {
  const arrow = useId().replaceAll(':', '');
  const boxes = layOutCodeMap(map);
  const { width, height } = mapSize(boxes);
  return (
    <svg
      className="code-map-picture"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      width={width}
      height={height}
    >
      <defs>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 0 L10 5 L0 10 z" className="code-map-arrow" />
        </marker>
      </defs>
      <CallLines boxes={boxes} map={map} arrow={arrow} />
      {boxes.map((box) => (
        <MapBoxShape
          key={box.key}
          api={api}
          box={box}
          isDynamic={box.top !== undefined && map.dynamicCallers.includes(box.top)}
        />
      ))}
    </svg>
  );
}

/** The code map: each stack as a box, with a line to every action it calls by name. A press on a box shows its stack. */
export function CodeMapView({ api }: { api: PluginApi }): ReactNode {
  const map = readCodeMap(api.program.read());
  if (map.nodes.length === 0) {
    return (
      <div className="rbs-tool-empty">
        <Icon name="code" />
        <p>{api.text.find('noStacks')}</p>
      </div>
    );
  }
  return (
    <div className="code-map" role="group" aria-label={api.text.find('map.title')}>
      <MapPicture api={api} map={map} />
    </div>
  );
}
