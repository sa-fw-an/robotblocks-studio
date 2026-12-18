import { useId } from 'react';
import type { ReactNode } from 'react';
import type { PluginGroup, PluginInfo } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { Icon, IconButton, pluginIcon } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import { hasSearch, inWordOrder } from '../window/word-order';
import { listTitles } from './toggle-question';
import type { PluginState } from './toggle-question';

// The headings in the order the page shows them. A plugin with no group goes under Other.
const GROUP_ORDER: readonly (PluginGroup | 'other')[] = [
  'blocks',
  'tools',
  'files',
  'app',
  'other',
];

type PluginListProps = {
  state: PluginState;
  // The plugins the preset and the user chose. Any other plugin that is on was added as a need.
  chosen: readonly string[];
  search: string;
  toggle: (plugin: string) => void;
  // The plugins that have their own settings section, and a way to open one.
  sectionNames: readonly string[];
  openSection: (name: string) => void;
};

// A need that was added by itself says who needs it; any other plugin says what it needs.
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

type PluginRowProps = {
  state: PluginState;
  info: PluginInfo;
  tag: string;
  toggle: () => void;
  // Opens the plugin's settings section; missing when it has none.
  openSettings: (() => void) | undefined;
};

function PluginRow({ state, info, tag, toggle, openSettings }: PluginRowProps): ReactNode {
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
      {openSettings !== undefined && (
        <IconButton
          icon="settings"
          label={fillWords(state.findText('plugins.openSettings'), { name: title })}
          onClick={openSettings}
        />
      )}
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

type GroupProps = PluginListProps & { group: PluginGroup | 'other'; plugins: PluginInfo[] };

function PluginGroupList(props: GroupProps): ReactNode {
  const { state, group } = props;
  const headingId = useId();
  return (
    <section className="rbs-plugin-group" aria-labelledby={headingId} data-plugin-group={group}>
      <h4 id={headingId}>{state.findText(`plugins.groups.${group}`)}</h4>
      <ul className="rbs-plugin-list">
        {props.plugins.map((info) => (
          <PluginRow
            key={info.name}
            state={state}
            info={info}
            tag={tagFor(state, props.chosen, info)}
            toggle={() => {
              props.toggle(info.name);
            }}
            openSettings={
              props.sectionNames.includes(info.name)
                ? () => {
                    props.openSection(info.name);
                  }
                : undefined
            }
          />
        ))}
      </ul>
    </section>
  );
}

/** One row per plugin under its group's heading, A to Z, with what it adds, a tag about its needs, and an on/off switch. */
export function PluginList(props: PluginListProps): ReactNode {
  const { state, search } = props;
  const shown = inWordOrder(state.catalog, (info) => state.findText(info.title)).filter((info) =>
    matchesSearch(state, info, search),
  );
  if (shown.length === 0) {
    return <EmptyState icon="puzzle" words={state.findText('plugins.noMatches')} />;
  }
  return GROUP_ORDER.map((group) => {
    const plugins = shown.filter((info) => (info.group ?? 'other') === group);
    if (plugins.length === 0) return null;
    return <PluginGroupList key={group} {...props} group={group} plugins={plugins} />;
  });
}
