import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { codeShapesOf } from '../code-shapes';
import { listExamples } from '../list-examples';
import type { ExampleGroup } from '../list-examples';

function ExampleList({ api, group }: { api: PluginApi; group: ExampleGroup }): ReactNode {
  const title = api.text.pluginTitle(group.plugin);
  return (
    <section aria-label={title}>
      <h3 className="code-help-title">{title}</h3>
      <ul className="code-help-list" dir="ltr">
        {group.examples.map((example) => (
          <li key={example}>
            <code>{example}</code>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How to write each block the code knows, built from the code shapes, with a box to search them. */
export function HowToWrite({ api }: { api: PluginApi }): ReactNode {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const searchId = useId();
  // Writing every example takes a while, so it is done only while the list shows, and only when the search changes.
  const groups = useMemo(
    () => (isOpen ? listExamples(codeShapesOf(api.blocks), search) : []),
    [api, isOpen, search],
  );
  return (
    <details
      className="code-help"
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
    >
      <summary>{api.text.find('howToWrite')}</summary>
      {isOpen && (
        <div className="rbs-tool-stack code-help-body">
          <label htmlFor={searchId}>{api.text.find('findExample')}</label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          {groups.length === 0 && <p>{api.text.find('noExamples')}</p>}
          {groups.map((group) => (
            <ExampleList key={group.plugin} api={api} group={group} />
          ))}
        </div>
      )}
    </details>
  );
}
