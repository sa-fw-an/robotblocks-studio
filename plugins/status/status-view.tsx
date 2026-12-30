import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ThreadStatus, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { HarmonyRow } from './harmony-row';
import { pickColumns } from './status-columns';
import type { StatusColumn } from './status-columns';
import { fieldValue, listFields, startingFields, valueText } from './status-values';
import { useThreadList } from './use-thread-list';
import './status.css';

const TIME_DECIMALS = 1;

// The Status tool has words for the fields the shipped plugins list; any other field shows its own name.
function fieldWord(api: PluginApi, field: string): string {
  const key = `fields.${field}`;
  const words = api.text.find(key);
  return words.endsWith(key) ? (field.split('.').at(-1) ?? field) : words;
}

// The blocks inside the status block pick the columns, read fresh so a change shows at once; with none, every field shows.
function listColumns(api: PluginApi, toolWindow: ToolWindow, threads: ThreadStatus[]) {
  const project = api.program.read();
  const setup = api.services.get<ToolsService>('tools').listSetup(project, toolWindow.openedFrom);
  const picked = pickColumns(project, setup);
  if (picked.length > 0) return picked;
  return listFields(threads).map((field): StatusColumn => ({ field }));
}

function ThreadRow({
  api,
  thread,
  columns,
}: {
  api: PluginApi;
  thread: ThreadStatus;
  columns: StatusColumn[];
}) {
  const yesNo = { yes: api.text.find('yes'), no: api.text.find('no') };
  const starting = startingFields(api);
  const name = thread.name || api.text.find('turtleNumber').replace('{number}', String(thread.id));
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{thread.time.toFixed(TIME_DECIMALS)}</td>
      {columns.map(({ field }, index) => {
        const value = fieldValue(api, thread, field, starting);
        return <td key={index}>{value === undefined ? '' : valueText(value, yesNo)}</td>;
      })}
    </tr>
  );
}

type TableProps = { api: PluginApi; threads: ThreadStatus[]; columns: StatusColumn[] };

function StatusTable({ api, threads, columns }: TableProps): ReactNode {
  return (
    <div className="status-scroll">
      <table className="status-table">
        <caption>{api.text.find('caption')}</caption>
        <thead>
          <tr>
            <th scope="col">{api.text.find('thread')}</th>
            <th scope="col">{api.text.find('time')}</th>
            {columns.map(({ field, variableName }, index) => (
              <th key={index} scope="col">
                {variableName ?? fieldWord(api, field)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {threads.map((thread) => (
            <ThreadRow key={thread.id} api={api} thread={thread} columns={columns} />
          ))}
        </tbody>
        <HarmonyRow api={api} threads={threads} columnCount={columns.length + 1} />
      </table>
    </div>
  );
}

function statusKey(isRunning: boolean, hasNoStart: boolean): string {
  if (isRunning) return 'running';
  return hasNoStart ? 'noStart' : 'ready';
}

/** The Status tool: a live table with a row for each running thread and a column for each value picked inside its block. */
export function StatusView({ api, toolWindow }: ToolProps): ReactNode {
  const threads = useThreadList(api);
  const columns = listColumns(api, toolWindow, threads);
  const [hasNoStart, setHasNoStart] = useState(false);
  const isRunning = threads.length > 0;
  // Play says false when no stack starts on Play; the status line then says what to add.
  const play = async () => {
    setHasNoStart(!(await api.tools.play()));
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{ name: 'play', label: api.text.find('play'), icon: 'play', act: () => void play() }}
      />
      <div className="rbs-tool-recipe-body">
        {isRunning ? (
          <StatusTable api={api} threads={threads} columns={columns} />
        ) : (
          <div className="rbs-tool-empty">
            <Icon name="table" />
            <p>{api.text.find('nothingRunning')}</p>
          </div>
        )}
      </div>
      <ToolStatusLine words={api.text.find(`statusLine.${statusKey(isRunning, hasNoStart)}`)} />
    </div>
  );
}
