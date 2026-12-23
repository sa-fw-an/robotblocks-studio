import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolChoices, ToolStatusLine } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import './code.css';
import { joinCode } from '../write-code';
import type { CodeLine } from '../write-code';
import { exampleAction, moreActions, playProject, runActions } from './code-actions';
import { CodeConsolePanel } from './code-console';
import { CodeEditor } from './code-editor';
import { CodeLines } from './code-lines';
import { CodeMapView } from './code-map-view';
import { HowToWrite } from './how-to-write';
import { useCodeConsole } from './use-code-console';
import type { CodeConsole } from './use-code-console';
import { useCodeLines } from './use-code-lines';
import { useRunOutput } from './use-run-output';
import type { LineOf } from './use-run-output';
import { useRunState } from './use-run-state';

type ViewParts = { api: PluginApi; lines: CodeLine[]; output: CodeConsole };

function CodeOrEmpty({ api, lines }: { api: PluginApi; lines: CodeLine[] }): ReactNode {
  return lines.length === 0 ? (
    <div className="rbs-tool-empty">
      <Icon name="code" />
      <p>{api.text.find('noStacks')}</p>
    </div>
  ) : (
    <CodeLines api={api} lines={lines} />
  );
}

// The code, or the map of which stacks call which actions, picked with two chips.
function ViewBody({ api, lines, output }: ViewParts): ReactNode {
  const [shown, setShown] = useState('code');
  const choices = [
    { value: 'code', label: api.text.find('map.code') },
    { value: 'map', label: api.text.find('map.title') },
  ];
  return (
    <div className="rbs-tool-recipe-body code-body">
      <ToolChoices
        label={api.text.find('map.show')}
        choices={choices}
        chosen={shown}
        onChoose={setShown}
      />
      {shown === 'map' ? <CodeMapView api={api} /> : <CodeOrEmpty api={api} lines={lines} />}
      <CodeConsolePanel api={api} output={output} />
      <HowToWrite api={api} />
    </div>
  );
}

// The code line of a block: in the last run of edited code, else in the code the blocks write.
function useLineOf(lines: readonly CodeLine[]) {
  const runLines = useRef(new Map<BlockId, number>());
  const lineOf: LineOf = (block) => {
    const ranLine = runLines.current.get(block);
    if (ranLine !== undefined) return ranLine;
    const index = lines.findIndex((line) => line.block === block);
    return index === -1 ? undefined : index + 1;
  };
  const setRunLines = (made: Map<BlockId, number>) => {
    runLines.current = made;
  };
  return { lineOf, setRunLines };
}

/** The Code tool: the project's stacks as JavaScript. A click on a line shows its block; Edit code changes the blocks. */
export function CodeView({ api, toolWindow }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const { lines, tops } = useCodeLines(api);
  // The text the editor starts from while editing: the blocks' code, or the example.
  const [editFrom, setEditFrom] = useState<string | undefined>(undefined);
  const output = useCodeConsole();
  const { lineOf, setRunLines } = useLineOf(lines);
  useRunOutput(api, lineOf, output);
  const run = useRunState(api);
  const code = joinCode(lines);
  if (editFrom !== undefined) {
    const close = () => {
      // New blocks can take the ids of the last run of edited code, so its lines no longer count.
      setRunLines(new Map());
      setEditFrom(undefined);
    };
    const parts = { api, toolWindow, code, tops, output, run, close, lineOf, setRunLines };
    return <CodeEditor {...parts} startText={editFrom} />;
  }
  const actions = runActions(api, run.status, () => void playProject(api, output));
  const items = [...moreActions({ api, code, output }), exampleAction(api, setEditFrom)];
  const edit: ToolAction = {
    name: 'edit',
    label: find('edit'),
    icon: 'pen',
    act: () => {
      setEditFrom(code);
    },
  };
  return (
    <div className="rbs-tool-recipe code-tool">
      <ToolActions
        main={actions.main}
        others={[...actions.others, edit]}
        more={{ label: find('more'), items }}
      />
      <ViewBody api={api} lines={lines} output={output} />
      <ToolStatusLine words={find('viewHint')} />
    </div>
  );
}
