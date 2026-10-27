import { defineBlock } from '@rbs/plugin-api';
import type { LinkPlace, ProjectBlock } from '@rbs/plugin-api';
import { listBlocksFrom, readBlock, stackIndexOf } from '../project-blocks';

const NEXT = 'next';

function placeFor(place: string): LinkPlace {
  return place === NEXT ? { kind: 'next' } : { kind: 'mouth', mouth: place };
}

function blockAt(parent: ProjectBlock, place: LinkPlace): string | undefined {
  return place.kind === 'next' ? parent.next : parent.inside?.[place.mouth];
}

export default defineBlock({
  name: 'connect-block',
  palette: 'program',
  shape: 'command',
  // Like v3's connect blocks: hangs a loose stack below a block, or in its `do` mouth.
  slots: {
    parent: { type: 'text', default: '' },
    place: { type: 'dropdown', default: NEXT, options: [NEXT, 'do'] },
    child: { type: 'text', default: '' },
  },
  run(ctx, { parent, place, child }) {
    const project = ctx.program.read();
    const parentBlock = readBlock(ctx, project, parent);
    readBlock(ctx, project, child);
    const index = stackIndexOf(project, child);
    const stack = project.stacks[index];
    if (stack === undefined) return ctx.fail('notLoose', { block: child });
    if (listBlocksFrom(project, child).includes(parent)) return ctx.fail('insideItself');
    const link = placeFor(place);
    if (blockAt(parentBlock, link) !== undefined) return ctx.fail('placeTaken', { block: parent });
    ctx.program.apply({
      label: 'program-blocks.connect-block.label',
      source: 'run',
      changes: [
        { kind: 'removeStack', index, stack },
        { kind: 'setLink', parent, place: link, after: child },
      ],
      focus: [child],
    });
  },
});
