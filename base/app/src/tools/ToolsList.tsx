import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import type { FindText } from '../find-text';
import { Icon, isIconName } from '@rbs/plugin-api';

type ToolsListProps = {
  registry: Pick<Kernel['registry'], 'tools'>;
  findText: FindText;
  open: (tool: string) => void;
};

/** One button per tool the plugins add, with its icon. Picking one opens its window (09 §6.2). */
export function ToolsList({ registry, findText, open }: ToolsListProps): ReactNode {
  return (
    <ul className="rbs-tools-list">
      {[...registry.tools].map(([tool, definition]) => (
        <li key={tool}>
          <button
            type="button"
            onClick={() => {
              open(tool);
            }}
          >
            <Icon name={isIconName(definition.icon) ? definition.icon : 'tool'} />
            <span>{findText(definition.title)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
