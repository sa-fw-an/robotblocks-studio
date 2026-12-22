import type {
  EditStep,
  PieceDefinition,
  PieceProps,
  PieceSpace,
  PlainObject,
  PluginContents,
} from '@rbs/plugin-api';
import { SEA_CONTENTS } from './test-base';

/** The sea plugin's own words, as its text/en.json would hold them. */
export const SEA_WORDS: PlainObject = {
  title: 'Sea',
  map: 'Map',
  depth: { label: 'Depth', help: 'How deep the sea is.' },
  calm: { label: 'Calm' },
  boat: 'Boat',
  harbour: 'Harbour',
  waves: 'Waves',
  tide: 'Tide',
  broken: 'Broken',
  net: 'Net',
  crab: 'Crab',
  keeper: 'Keeper',
  adder: 'Adder',
  count: 'Count',
  rendered: 'Rendered',
  nothing: 'Nothing',
  long: 'Long',
  nothingToSave: 'There is nothing to save.',
};

/** Plain words, as a piece or a stand-in shows them. */
export function Words({ text }: { text: string }) {
  return <span>{text}</span>;
}

function Broken(): never {
  throw new Error('This piece is broken');
}

/** A status item whose view throws while drawing. */
export const BROKEN_PIECE: PieceDefinition = {
  name: 'broken',
  space: 'status.bar',
  order: 500,
  label: 'sea.broken',
  view: Broken,
};

// Each piece shows its name only if it was handed its plugin's api.
function piece(name: string, space: PieceSpace, order: number) {
  return {
    name,
    space,
    order,
    label: `sea.${name}`,
    view: ({ api }: PieceProps) => (
      <Words text={typeof api.program.read === 'function' ? name : ''} />
    ),
  };
}

/** The sea plugin with a piece in every space a plugin may fill, and two settings. */
export const SEA_WITH_PIECES: PluginContents = {
  ...SEA_CONTENTS,
  // The test colours are names, not #RRGGBB, so the window gets none; the theme tests cover colours.
  colors: {},
  pieces: [
    piece('boat', 'toolbar.end', 400),
    piece('harbour', 'toolbar.end', 850),
    piece('waves', 'stage', 10),
    piece('tide', 'status.bar', 400),
  ],
  settings: [
    { name: 'depth', label: 'sea.depth.label', scope: 'project', type: 'number', default: 3 },
    { name: 'calm', label: 'sea.calm.label', scope: 'user', type: 'yes-no', default: false },
  ],
};

/** An edit step that adds a `sea.start` stack, so Play has something to start. */
export function addStart(id: string): EditStep {
  return {
    label: 'Add start',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'sea.start' } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}
