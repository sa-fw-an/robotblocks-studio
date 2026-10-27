import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ThreadStatus, ToolProps } from '@rbs/plugin-api';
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

function ThreadRow({
  api,
  thread,
  fields,
}: {
  api: PluginApi;
  thread: ThreadStatus;
  fields: string[];
}) {
  const yesNo = { yes: api.text.find('yes'), no: api.text.find('no') };
  return (
    <tr>
      <th scope="row">{thread.name}</th>
      <td>{thread.time.toFixed(TIME_DECIMALS)}</td>
      {fields.map((field) => {
        const value = thread.fields[field];
        return <td key={field}>{value === undefined ? '' : valueText(value, yesNo)}</td>;
      })}
    </tr>
  );
}

/** The Status tool: a live table with a row for each running thread and a column for each field plugins list in `showInStatus`. */
export function StatusView({ api }: ToolProps): ReactNode {
  const threads = useThreadList(api);
  const fields = listFields(threads);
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
            {fields.map((field) => (
              <th key={field} scope="col">
                {fieldWord(api, field)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {threads.map((thread) => (
            <ThreadRow key={thread.id} api={api} thread={thread} fields={fields} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
