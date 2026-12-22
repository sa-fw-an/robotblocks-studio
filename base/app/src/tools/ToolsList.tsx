import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import { Icon, isIconName } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { blockColorVariables } from '../themes/theme';
import { EmptyState } from '../window/EmptyState';
import { ListSearch } from '../window/ListSearch';
import { hasSearch, inWordOrder } from '../window/word-order';
import './tool-parts.css';
import './tools-list.css';

type ToolsListProps = {
  registry: Pick<Kernel['registry'], 'tools' | 'toolGroups'>;
  findText: FindText;
  open: (tool: string) => void;
  // Opens Settings › Blocks and tools at its Tools group, for when no tool is on.
  turnOnTools: () => void;
};

type ToolEntry = {
  tool: string;
  icon: IconName;
  title: string;
  description: string;
  group: string | undefined;
  color: string | undefined;
};

type ShownGroup = { name: string; title: string; entries: ToolEntry[] };

// The name of the heading for tools that name no group, or a group no plugin added.
const MORE_TOOLS = '';

function readTools(registry: ToolsListProps['registry'], findText: FindText): ToolEntry[] {
  return [...registry.tools].map(([tool, definition]) => ({
    tool,
    icon: isIconName(definition.icon) ? definition.icon : 'tool',
    title: findText(definition.title),
    description: definition.description === undefined ? '' : findText(definition.description),
    group: definition.group,
    color: definition.color,
  }));
}

/** The tools in their groups, in the order the plugins added the groups, then the rest under "More tools". */
function inGroups(entries: ToolEntry[], props: ToolsListProps): ShownGroup[] {
  const groupNames = [...props.registry.toolGroups.keys()];
  const groupOf = (entry: ToolEntry) =>
    entry.group !== undefined && groupNames.includes(entry.group) ? entry.group : MORE_TOOLS;
  const groups = [...props.registry.toolGroups].map(([name, group]) => ({
    name,
    title: props.findText(group.title),
  }));
  groups.push({ name: MORE_TOOLS, title: props.findText('window.toolsList.moreTools') });
  return groups
    .map((group) => ({
      ...group,
      entries: entries.filter((entry) => groupOf(entry) === group.name),
    }))
    .filter((group) => group.entries.length > 0);
}

// The tile is a soft wash of the tool's block colour, so tools that make the same kind of thing look alike.
// The colour goes in as the tile's text colour; tools-list.css mixes it into the background.
function tileStyle(color: string | undefined): CSSProperties | undefined {
  if (color === undefined) return undefined;
  return { color: `var(${blockColorVariables(color).fill})` };
}

function ToolRow({ entry, open }: { entry: ToolEntry; open: (tool: string) => void }) {
  return (
    <li>
      <button
        type="button"
        className="rbs-tools-row"
        onClick={() => {
          open(entry.tool);
        }}
      >
        <span className="rbs-tools-tile" style={tileStyle(entry.color)} aria-hidden="true">
          <Icon name={entry.icon} />
        </span>
        <span className="rbs-tools-row-title">{entry.title}</span>
        {entry.description !== '' && (
          <span className="rbs-tools-row-description">{entry.description}</span>
        )}
      </button>
    </li>
  );
}

// With no tool on, the list says so and offers the way to turn some on.
function NoTools({ findText, turnOnTools }: ToolsListProps): ReactNode {
  return (
    <div className="rbs-tools-none">
      <EmptyState icon="tool" words={findText('window.toolsList.noTools')} />
      <button type="button" onClick={turnOnTools}>
        {findText('window.toolsList.turnOn')}
      </button>
    </div>
  );
}

/** Every tool the plugins add, in its group, each with its tile, name and one line, under a search box. Picking one opens it. */
export function ToolsList(props: ToolsListProps): ReactNode {
  const { findText, open } = props;
  const [search, setSearch] = useState('');
  const found = readTools(props.registry, findText).filter((entry) =>
    hasSearch(`${entry.title} ${entry.description}`, search),
  );
  const groups = inGroups(
    inWordOrder(found, (entry) => entry.title),
    props,
  );
  return (
    <>
      <ListSearch
        label={findText('window.toolsList.search')}
        search={search}
        setSearch={setSearch}
      />
      {props.registry.tools.size === 0 && <NoTools {...props} />}
      {props.registry.tools.size > 0 && groups.length === 0 && (
        <EmptyState icon="tool" words={findText('window.toolsList.noMatches')} />
      )}
      {groups.map((group) => (
        <section key={group.name} className="rbs-tools-group" aria-label={group.title}>
          <h3 className="rbs-tool-heading rbs-tools-group-title">{group.title}</h3>
          <ul className="rbs-tools-group-list">
            {group.entries.map((entry) => (
              <ToolRow key={entry.tool} entry={entry} open={open} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
