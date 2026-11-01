import { useId } from 'react';
import type { ReactNode } from 'react';
import type { PluginInfo } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { hasSearch, inWordOrder } from '../window/word-order';
import { listTitles } from './toggle-question';
import type { PluginState } from './toggle-question';

type PluginListProps = {
  state: PluginState;
  // The plugins the preset and the user chose. Any other plugin that is on was added as a need (03 §11.1).
  chosen: readonly string[];
  search: string;
  toggle: (plugin: string) => void;
};

// A need that was added by itself says who needs it; any other plugin says what it needs (09 §5.1).
function tagFor(state: PluginState, chosen: readonly string[], info: PluginInfo): string {
  const needers = state.on.filter((name) => {
    const needer = state.catalog.find((candidate) => candidate.name === name);
    return needer?.needs.includes(info.name) ?? false;
  });
  const isAddedAsNeed = state.on.includes(info.name) && !chosen.includes(info.name);
  if (isAddedAsNeed && needers.length > 0) {
    return fillWords(state.findText('plugins.tagNeededBy'), { names: listTitles(state, needers) });
  }
  if (info.needs.length === 0) return '';
  return fillWords(state.findText('plugins.tagNeeds'), { names: listTitles(state, info.needs) });
}

type PluginRowProps = { state: PluginState; info: PluginInfo; tag: string; toggle: () => void };

function PluginRow({ state, info, tag, toggle }: PluginRowProps): ReactNode {
  const aboutId = useId();
  const title = state.findText(info.title);
  return (
    <li className="rbs-plugin-row">
      <Icon name={pluginIcon(info.icon)} />
      <span className="rbs-plugin-words">
        <span className="rbs-plugin-name">{title}</span>
        {tag !== '' && <span className="rbs-plugin-tag">{tag}</span>}
        <span id={aboutId} className="rbs-plugin-about">
          {state.findText(info.description)}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={title}
        aria-describedby={aboutId}
        checked={state.on.includes(info.name)}
        onChange={toggle}
      />
    </li>
  );
}

function matchesSearch(state: PluginState, info: PluginInfo, search: string): boolean {
  return hasSearch(`${state.findText(info.title)} ${state.findText(info.description)}`, search);
}

/** One row per plugin, A to Z, with its name, what it adds, a tag about its needs, and an on/off switch (09 §5.1). */
export function PluginList({ state, chosen, search, toggle }: PluginListProps): ReactNode {
  const shown = inWordOrder(state.catalog, (info) => state.findText(info.title)).filter((info) =>
    matchesSearch(state, info, search),
  );
  if (shown.length === 0) {
    return <EmptyState icon="puzzle" words={state.findText('plugins.noMatches')} />;
  }
  return (
    <ul className="rbs-plugin-list">
      {shown.map((info) => (
        <PluginRow
          key={info.name}
          state={state}
          info={info}
          tag={tagFor(state, chosen, info)}
          toggle={() => {
            toggle(info.name);
          }}
        />
      ))}
    </ul>
  );
}
