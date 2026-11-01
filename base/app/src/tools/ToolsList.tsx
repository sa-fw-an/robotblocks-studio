import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import type { FindText } from '../find-text';
import { Icon, isIconName } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { ListSearch } from '../window/ListSearch';
import { hasSearch, inWordOrder } from '../window/word-order';

type ToolsListProps = {
  registry: Pick<Kernel['registry'], 'tools'>;
  findText: FindText;
  open: (tool: string) => void;
};

/** One button per tool the plugins add, with its icon, A to Z, under a search box. Picking one opens its window (09 §6.2). */
export function ToolsList({ registry, findText, open }: ToolsListProps): ReactNode {
  const [search, setSearch] = useState('');
  const tools = [...registry.tools].map(([tool, definition]) => ({
    tool,
    icon: isIconName(definition.icon) ? definition.icon : 'tool',
    title: findText(definition.title),
  }));
  const shown = inWordOrder(tools, (entry) => entry.title).filter((entry) =>
    hasSearch(entry.title, search),
  );
  return (
    <>
      <ListSearch
        label={findText('window.toolsList.search')}
        search={search}
        setSearch={setSearch}
      />
      {shown.length === 0 && (
        <EmptyState icon="tool" words={findText('window.toolsList.noMatches')} />
      )}
      <ul className="rbs-tools-list">
        {shown.map((entry) => (
          <li key={entry.tool}>
            <button
              type="button"
              onClick={() => {
                open(entry.tool);
              }}
            >
              <Icon name={entry.icon} />
              <span>{entry.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
