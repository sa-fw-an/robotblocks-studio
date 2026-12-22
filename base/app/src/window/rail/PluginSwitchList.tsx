import { useId } from 'react';
import type { ReactNode } from 'react';
import type { Registry } from '@rbs/kernel';
import type { FindText } from '../../find-text';
import type { AppWindowProps } from '../app-window-props';
import { EmptyState } from '../EmptyState';
import { inWordOrder } from '../word-order';
import { PaletteTile } from './PaletteTile';

type PluginSwitches = AppWindowProps['pluginSwitches'];
type PluginSwitch = PluginSwitches['list'][number];

type PluginSwitchListProps = {
  switches: PluginSwitches;
  registry: Pick<Registry, 'palettes'>;
  findText: FindText;
};

// The colour of the plugin's first palette. A plugin that is off has no palettes loaded, so it has none.
function colorOfPlugin(registry: Pick<Registry, 'palettes'>, plugin: string): string | undefined {
  const palette = [...registry.palettes].find(([fullName]) => fullName.startsWith(`${plugin}.`));
  return palette === undefined ? undefined : `${plugin}.${palette[1].color}`;
}

type SwitchRowProps = { entry: PluginSwitch; colorName: string | undefined } & Pick<
  PluginSwitchListProps,
  'switches' | 'findText'
>;

function SwitchRow({ entry, colorName, switches, findText }: SwitchRowProps): ReactNode {
  const aboutId = useId();
  const title = findText(entry.info.title);
  return (
    <li className="rbs-add-row">
      <PaletteTile icon={entry.info.icon} colorName={colorName} />
      <span className="rbs-add-words">
        <span className="rbs-add-name">{title}</span>
        <span id={aboutId} className="rbs-add-about" title={findText(entry.info.description)}>
          {findText(entry.info.description)}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={title}
        aria-describedby={aboutId}
        checked={entry.isOn}
        onChange={() => {
          if (entry.isOn) switches.turnOff([entry.info.name]);
          else switches.turnOn([entry.info.name]);
        }}
      />
    </li>
  );
}

/** The side panel's Add view: each plugin the preset leaves out, A to Z, with what it adds and a switch.
    Switching one rebuilds the app with it on or off. */
export function PluginSwitchList({
  switches,
  registry,
  findText,
}: PluginSwitchListProps): ReactNode {
  const extras = switches.list.filter((entry) => !entry.isInPreset);
  if (extras.length === 0) {
    return <EmptyState icon="puzzle" words={findText('window.rail.nothingToAdd')} />;
  }
  return (
    <ul className="rbs-add-list">
      {inWordOrder(extras, (entry) => findText(entry.info.title)).map((entry) => (
        <SwitchRow
          key={entry.info.name}
          entry={entry}
          colorName={colorOfPlugin(registry, entry.info.name)}
          switches={switches}
          findText={findText}
        />
      ))}
    </ul>
  );
}
