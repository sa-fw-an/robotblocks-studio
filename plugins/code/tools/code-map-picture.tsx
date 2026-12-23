import { useId } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CodeMap, MapNode } from '../code-map';
import { layOutCodeMap } from '../code-map-layout';
import type { MapBox } from '../code-map-layout';
import { isLoopCall } from '../code-map-loops';
import type { Loops } from '../code-map-loops';

// Sizes in the map's own units, which are pixels at 100%.
const BOX_WIDTH = 132;
const BOX_HEIGHT = 36;
const COLUMN_GAP = 24;
const LAYER_GAP = 64;
const EDGE = 12;
/** The mark on a box whose action calls itself, so it is not told by its color alone. */
export const LOOP_MARK = '↻ ';
export const LIST_SEPARATOR = ', ';
const LONGEST_NAME = 15;
// Room at the side for the lines that go back up.
const SIDE = 40;

function boxX(box: MapBox): number {
  return EDGE + box.spot.place * (BOX_WIDTH + COLUMN_GAP);
}

function boxY(box: MapBox): number {
  return EDGE + box.spot.layer * (BOX_HEIGHT + LAYER_GAP);
}

function shortName(name: string): string {
  return name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME - 1)}…` : name;
}

// What a box is, in words, like `action jump`.
function boxWords(api: PluginApi, box: MapBox): string {
  if (box.top === undefined) return api.text.find('map.missing').replace('{name}', () => box.name);
  if (!box.isAction) return box.name === '' ? api.text.find('map.start') : box.name;
  return api.text.find('map.action').replace('{name}', () => box.name);
}

// How an action calls itself, in a sentence; none when it doesn't.
function loopWords(api: PluginApi, others: readonly MapNode[] | undefined): string[] {
  if (others === undefined) return [];
  if (others.length === 0) return [api.text.find('map.callsItself')];
  const names = others.map(({ name }) => name);
  return [
    api.text.find('map.callsItselfThrough').replace('{names}', () => names.join(LIST_SEPARATOR)),
  ];
}

type BoxProps = {
  api: PluginApi;
  box: MapBox;
  // Sentences after its name, like that it calls itself.
  notes: readonly string[];
  isDynamic: boolean;
  isLooping: boolean;
};

// A stack's box is a button that shows its top block; a missing action is a dashed box with nothing to show.
function MapBoxShape({ api, box, notes, isDynamic, isLooping }: BoxProps): ReactNode {
  const name = boxWords(api, box);
  const words = [name, ...notes].join('. ');
  const { top } = box;
  const kind = top === undefined ? 'missing' : box.isAction ? 'action' : 'start';
  return (
    <g
      className="code-map-box"
      data-kind={kind}
      role={top === undefined ? 'img' : 'button'}
      tabIndex={top === undefined ? undefined : 0}
      data-loop={isLooping}
      aria-label={words}
      onClick={() => {
        if (top !== undefined) api.tools.showBlock(top);
      }}
      onKeyDown={(event) => {
        if (top === undefined || (event.key !== 'Enter' && event.key !== ' ')) return;
        // Space would scroll the map too.
        event.preventDefault();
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
        {isLooping ? LOOP_MARK : ''}
        {shortName(box.name === '' ? name : box.name)}
        {isDynamic ? ' ?' : ''}
      </text>
    </g>
  );
}

// Round the right side, for a call back up to a higher layer.
function pathRoundTheSide(from: MapBox, to: MapBox): string {
  const startX = boxX(from) + BOX_WIDTH;
  const endX = boxX(to) + BOX_WIDTH;
  const startY = boxY(from) + BOX_HEIGHT / 2;
  const endY = boxY(to) + BOX_HEIGHT / 2;
  const out = Math.max(startX, endX) + SIDE;
  return `M${startX} ${startY} C ${out} ${startY}, ${out} ${endY}, ${endX} ${endY}`;
}

// Down to a lower layer; along its own layer it dips under the boxes; an action that calls itself gets a loop at its side.
function linePath(from: MapBox, to: MapBox): string {
  if (from === to) return `M${boxX(from) + BOX_WIDTH} ${boxY(from) + 10} c 28 -14 28 30 0 16`;
  if (to.spot.layer < from.spot.layer) return pathRoundTheSide(from, to);
  const startX = boxX(from) + BOX_WIDTH / 2;
  const endX = boxX(to) + BOX_WIDTH / 2;
  const startY = boxY(from) + BOX_HEIGHT;
  if (to.spot.layer === from.spot.layer) {
    const dip = startY + LAYER_GAP / 2;
    return `M${startX} ${startY} C ${startX} ${dip}, ${endX} ${dip}, ${endX} ${startY}`;
  }
  const endY = boxY(to);
  return `M${startX} ${startY} C ${startX} ${startY + 30}, ${endX} ${endY - 30}, ${endX} ${endY}`;
}

function mapSize(boxes: readonly MapBox[]): { width: number; height: number } {
  const places = Math.max(1, ...boxes.map((box) => box.spot.place + 1));
  const layers = Math.max(1, ...boxes.map((box) => box.spot.layer + 1));
  return {
    width: 2 * EDGE + places * BOX_WIDTH + (places - 1) * COLUMN_GAP + SIDE,
    // Room under the last layer for a line that dips there.
    height: 2 * EDGE + LAYER_GAP / 2 + layers * BOX_HEIGHT + (layers - 1) * LAYER_GAP,
  };
}

function findBox(
  boxes: readonly MapBox[],
  top: string | undefined,
  name: string,
): MapBox | undefined {
  return boxes.find((box) => (top === undefined ? box.key === `missing:${name}` : box.top === top));
}

type LinesProps = { boxes: MapBox[]; map: CodeMap; loops: Loops; arrow: string };

type PictureProps = { api: PluginApi; map: CodeMap; loops: Loops; zoom: number };

function CallLines({ boxes, map, loops, arrow }: LinesProps) {
  return map.calls.map((call, index) => {
    const from = findBox(boxes, call.from, call.name);
    const to = findBox(boxes, call.to, call.name);
    if (from === undefined || to === undefined) return null;
    const isLoop = isLoopCall(loops, call);
    return (
      <path
        key={index}
        className="code-map-line"
        data-loop={isLoop}
        d={linePath(from, to)}
        markerEnd={`url(#${arrow}${isLoop ? '-loop' : ''})`}
      />
    );
  });
}

function ArrowHead({ id, isLoop }: { id: string; isLoop: boolean }): ReactNode {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      markerUnits="userSpaceOnUse"
      orient="auto"
    >
      <path d="M0 0 L10 5 L0 10 z" className="code-map-arrow" data-loop={isLoop} />
    </marker>
  );
}

/** The boxes of the map and the lines between them, `zoom` times their own size. */
export function CodeMapPicture({ api, map, loops, zoom }: PictureProps): ReactNode {
  const arrow = useId().replaceAll(':', '');
  const boxes = layOutCodeMap(map);
  const { width, height } = mapSize(boxes);
  return (
    <svg
      className="code-map-picture"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      width={width * zoom}
      height={height * zoom}
    >
      <defs>
        <ArrowHead id={arrow} isLoop={false} />
        <ArrowHead id={`${arrow}-loop`} isLoop />
      </defs>
      <CallLines boxes={boxes} map={map} loops={loops} arrow={arrow} />
      {boxes.map((box) => {
        const isDynamic = box.top !== undefined && map.dynamicCallers.includes(box.top);
        const others = box.top === undefined ? undefined : loops.get(box.top);
        const notes = [
          ...loopWords(api, others),
          ...(isDynamic ? [api.text.find('map.dynamic')] : []),
        ];
        const parts = { api, box, notes, isDynamic, isLooping: others !== undefined };
        return <MapBoxShape key={box.key} {...parts} />;
      })}
    </svg>
  );
}
