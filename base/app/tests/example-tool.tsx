import type { EditStep, Project, ToolDefinition, ToolProps } from '@rbs/plugin-api';

// The example tool's words, as its plugin's text/en.json would hold them.
const ADDER_WORDS = { add: 'Add a swim block', done: 'Done' };

// A free id: the project's own ids are short and random, so one more number is enough here.
function freeId(project: Project): string {
  let number = Object.keys(project.blocks).length + 1;
  while (project.blocks[`added${number}`] !== undefined) number += 1;
  return `added${number}`;
}

// One tool action is one edit step, however many changes it holds, so one undo takes it back (05 §4.3).
function addSwimStep(project: Project): EditStep {
  const id = freeId(project);
  return {
    label: 'sea.adder.addBlock',
    source: 'tool',
    changes: [
      { kind: 'addBlock', id, block: { name: 'sea.swim', slots: { far: 4 } } },
      { kind: 'addStack', index: project.stacks.length, stack: { top: id, x: 40, y: 40 } },
    ],
    focus: [id],
  };
}

/** The example tool's view: it reads the project, adds a block with one edit step, and closes itself. */
function AdderView({ api, toolWindow }: ToolProps) {
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          api.program.apply(addSwimStep(api.program.read()));
        }}
      >
        {ADDER_WORDS.add}
      </button>
      <button
        type="button"
        onClick={() => {
          toolWindow.close();
        }}
      >
        {ADDER_WORDS.done}
      </button>
    </div>
  );
}

/** A tiny tool that proves the tool contract end to end. Used only in tests, never shipped. */
export const ADDER_TOOL: ToolDefinition = {
  name: 'adder',
  title: 'sea.adder',
  icon: 'grid',
  view: AdderView,
  minWidth: 240,
  minHeight: 160,
};
