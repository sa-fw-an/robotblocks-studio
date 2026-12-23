import './other-people.css';
import { memo, useEffect, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, Dispatch, ReactNode, SetStateAction } from 'react';
import type { BlockId, Position, Project, ShownPerson } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { personColorVariable } from '../themes/theme';
import { worldArea } from './area';
import type { Area } from './area';
import type { BlockEditor } from './block-editor';
import { findBox } from './find-box';
import type { StackLayout } from './layout-types';
import { listSelectedBlocks } from './selection';
import { isDrawn } from './stack-view';

// A pointer that has not moved for this long fades away.
const STILL_MILLISECONDS = 5000;
const ARROW = 'M1 1 L1 16 L5.2 12.4 L8 18.6 L10.8 17.4 L8.1 11.4 L13.6 11 Z';

function personColor(color: number): CSSProperties {
  return { color: `var(${personColorVariable(color)})` };
}

// Where each person's pointer has been still long enough to fade, by their id.
type StillPlaces = Readonly<Record<string, string>>;

function placeText({ x, y }: Position): string {
  return `${x} ${y}`;
}

function hasFaded(still: StillPlaces, id: string, place: Position): boolean {
  return still[id] === placeText(place);
}

type PointerProps = Position & {
  id: string;
  name: string;
  color: number;
  zoom: number;
  isFaded: boolean;
  setStill: Dispatch<SetStateAction<StillPlaces>>;
};

// The arrow and the name keep their size on screen: they shrink by as much as the zoom grows.
const PersonPointer = memo(function PersonPointer(props: PointerProps) {
  const { id, x, y, name, color, zoom, isFaded, setStill } = props;
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStill((still) => ({ ...still, [id]: placeText({ x, y }) }));
    }, STILL_MILLISECONDS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [id, x, y, setStill]);
  return (
    <div
      className="rbs-person-pointer"
      data-still={isFaded || undefined}
      style={{ ...personColor(color), transform: `translate(${x}px, ${y}px)` }}
    >
      <div className="rbs-person-mark" style={{ scale: String(1 / zoom) }}>
        <svg className="rbs-person-arrow" width="16" height="20">
          <path d={ARROW} />
        </svg>
        <span className="rbs-person-name">
          <span>{name}</span>
        </span>
      </div>
    </div>
  );
});

type RingsProps = {
  // The ids of the selected blocks with a space between, so the rings are drawn again only when they change.
  blocks: string;
  color: number;
  project: Project;
  layouts: readonly StackLayout[];
  area: Area | undefined;
};

const SelectionRings = memo(function SelectionRings(props: RingsProps) {
  const covered = [...listSelectedBlocks(props.project, props.blocks.split(' '))];
  return (
    <svg className="rbs-person-rings" style={personColor(props.color)}>
      {covered.map((id) => {
        const found = findBox(props.layouts, id);
        if (found === undefined || !isDrawn(props.area, found.stack, found.box)) return null;
        const { left, top } = worldArea(found.stack, found.box);
        return <path key={id} d={found.box.outline} transform={`translate(${left} ${top})`} />;
      })}
    </svg>
  );
});

function groupByBlock(people: readonly ShownPerson[]): Map<BlockId, ShownPerson[]> {
  const byBlock = new Map<BlockId, ShownPerson[]>();
  for (const person of people) {
    for (const block of person.place?.blocks ?? []) {
      byBlock.set(block, [...(byBlock.get(block) ?? []), person]);
    }
  }
  return byBlock;
}

type OtherPeopleProps = Pick<RingsProps, 'project' | 'layouts' | 'area'> & {
  editor: BlockEditor;
};

type TagsProps = Pick<RingsProps, 'layouts'> & {
  people: readonly ShownPerson[];
  zoom: number;
  still: StillPlaces;
};

function isInside({ left, top, right, bottom }: Area, { x, y }: Position): boolean {
  return x >= left && x <= right && y >= top && y <= bottom;
}

// The names on top of each selected block, side by side when several people selected the same one.
function SelectionNames({ people, layouts, zoom, still }: TagsProps): ReactNode {
  return [...groupByBlock(people)].map(([block, selectors]) => {
    const found = findBox(layouts, block);
    if (found === undefined) return null;
    const area = worldArea(found.stack, found.box);
    const { left, top } = area;
    // A pointer on the block says the name already, until it fades.
    const named = selectors.filter(
      ({ id, place }) => place === null || hasFaded(still, id, place) || !isInside(area, place),
    );
    return (
      <div key={block} className="rbs-person-tags" style={{ left, top, scale: String(1 / zoom) }}>
        {named.map(({ id, name, color }) => (
          <span key={id} className="rbs-person-name" style={personColor(color)}>
            <span>{name}</span>
          </span>
        ))}
      </div>
    );
  });
}

/** Where the other people are: a pointer with a name each, and a ring round the blocks they selected.
 * It listens to the people by itself, so when they move no block is drawn again. */
export function OtherPeople({ editor, project, layouts, area }: OtherPeopleProps): ReactNode {
  const shown = useSyncExternalStore(editor.people.subscribe, editor.people.read);
  const zoom = useStore(editor.workspace, (state) => state.camera.zoom);
  const [still, setStill] = useState<StillPlaces>({});
  if (shown.length === 0) return null;
  return (
    <div className="rbs-other-people" aria-hidden="true">
      {shown.map(({ id, color, place }) =>
        place === null || place.blocks.length === 0 ? null : (
          <SelectionRings
            key={id}
            blocks={place.blocks.join(' ')}
            {...{ color, project, layouts, area }}
          />
        ),
      )}
      <SelectionNames people={shown} {...{ layouts, zoom, still }} />
      {shown.map(({ id, name, color, place }) =>
        place === null ? null : (
          <PersonPointer
            key={id}
            x={place.x}
            y={place.y}
            isFaded={hasFaded(still, id, place)}
            {...{ id, name, color, zoom, setStill }}
          />
        ),
      )}
    </div>
  );
}
