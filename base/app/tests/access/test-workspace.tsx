import { render, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import type { BlockId, Project } from '@rbs/plugin-api';
import { connectProgram, makeEditorView } from '../../src/index';
import type { ProjectSource } from '../../src/index';
import {
  useBlockKeyboard,
  useSlotKeyboard,
  useStackGroup,
  useStartAdding,
  useWorkspaceTree,
} from '../../src/access/access-hooks';
import { AccessProvider } from '../../src/access/access-provider';
import { makeAnnouncer } from '../../src/access/announcer';
import { LiveRegions } from '../../src/access/live-regions';
import { makeFakeDeleteStep, makeFakeRules } from './fake-rules';
import { startSeaProject } from './sea-project';

// A plain stand-in for the editor's drawing: each part spreads the keyboard props on itself.
// The project comes down as a prop, as the editor's layouts do, so a part redrawn alone shows the project it was drawn with.
function Slot({ block, slot, project }: { block: BlockId; slot: string; project: Project }) {
  const value = project.blocks[block]?.slots?.[slot];
  const plugged =
    typeof value === 'object' && value !== null && 'block' in value ? value : undefined;
  return (
    <span {...useSlotKeyboard(block, slot)}>
      {plugged !== undefined && typeof plugged.block === 'string' && (
        <Block id={plugged.block} project={project} />
      )}
    </span>
  );
}

function Block({ id, project }: { id: BlockId; project: Project }) {
  const block = project.blocks[id];
  const keyboard = useBlockKeyboard(id);
  if (block === undefined) return null;
  return (
    <>
      <div {...keyboard}>
        {Object.keys(block.slots ?? {}).map((slot) => (
          <Slot key={slot} block={id} slot={slot} project={project} />
        ))}
        {Object.values(block.collapsed === true ? {} : (block.inside ?? {})).map((first) => (
          <Block key={first} id={first} project={project} />
        ))}
      </div>
      {block.next !== undefined && <Block id={block.next} project={project} />}
    </>
  );
}

function Stack({ top, project }: { top: BlockId; project: Project }) {
  return (
    <div {...useStackGroup(top)}>
      <Block id={top} project={project} />
    </div>
  );
}

function Palette({ label }: { label: string }) {
  const startAdding = useStartAdding();
  function addSwim(): void {
    startAdding({ kind: 'new', fullName: 'sea.swim' });
  }
  return <button type="button" aria-label={label} onClick={addSwim} />;
}

function Workspace({ source, paletteLabel }: { source: ProjectSource; paletteLabel: string }) {
  const project = useSyncExternalStore(
    (listener) => source.subscribe(listener),
    () => source.read(),
  );
  return (
    <>
      <div {...useWorkspaceTree()}>
        {project.stacks.map((stack) => (
          <Stack key={stack.top} top={stack.top} project={project} />
        ))}
      </div>
      <Palette label={paletteLabel} />
    </>
  );
}

// Runs are recorded, and deletes are real edit steps.
function makeFakeActions(source: ProjectSource, ran: BlockId[]) {
  return {
    runStack: (top: BlockId) => ran.push(top),
    deleteBlock: (block: BlockId) => {
      source.apply(makeFakeDeleteStep(source.read(), block));
    },
    openBlockMenu: () => undefined,
    focusPalettes: () => {
      screen.getByRole('button', { name: 'swim' }).focus();
    },
    // The editor's own tests check help, cut, duplicate and pull out with the real editor.
    showHelp: () => undefined,
    cutBlocks: () => undefined,
    duplicateBlocks: () => Promise.resolve(undefined),
    pullOutValue: () => undefined,
  };
}

/** Draws a project with the keyboard layer around it, with fake edit rules and actions. */
export async function renderWorkspace(project?: Project) {
  const sea = await startSeaProject(project);
  const source = connectProgram(sea.program, sea.kernel.messages);
  const view = makeEditorView();
  const announcer = makeAnnouncer();
  const rules = makeFakeRules();
  const ran: BlockId[] = [];
  const actions = makeFakeActions(source, ran);
  const parts = {
    source,
    view,
    findText: sea.findText,
    lookUp: sea.lookUp,
    findSlotType: (fullName: string) => sea.kernel.registry.slotTypes.get(fullName),
    rules,
    actions,
    announcer,
  };
  render(
    <>
      <LiveRegions announcer={announcer} />
      <AccessProvider parts={parts}>
        <Workspace source={source} paletteLabel={sea.findText('sea.swim.label')} />
      </AccessProvider>
    </>,
  );
  return { source, view, announcer, rules, ran };
}
