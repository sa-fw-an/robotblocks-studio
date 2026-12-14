import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ThreadStatus, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { HarmonyRow } from './harmony-row';
import { pickColumns } from './status-columns';
import type { StatusColumn } from './status-columns';
import { listFields, valueText } from './status-values';
import { useThreadList } from './use-thread-list';

const TOOL_STYLE: CSSProperties = { padding: 12, overflowX: 'auto' };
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
  return (
    <tr>
      <th scope="row">{thread.name}</th>
      <td>{thread.time.toFixed(TIME_DECIMALS)}</td>
      {columns.map(({ field }, index) => {
        const value = thread.fields[field];
        return <td key={index}>{value === undefined ? '' : valueText(value, yesNo)}</td>;
      })}
    </tr>
  );
}

/** The Status tool: a live table with a row for each running thread and a column for each value picked inside its block. */
export function StatusView({ api, toolWindow }: ToolProps): ReactNode {
  const threads = useThreadList(api);
  const columns = listColumns(api, toolWindow, threads);
  if (threads.length === 0) {
    return <p style={TOOL_STYLE}>{api.text.find('nothingRunning')}</p>;
  }
  return (
    <div style={TOOL_STYLE}>
      <table>
        <caption style={{ textAlign: 'start' }}>{api.text.find('caption')}</caption>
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
