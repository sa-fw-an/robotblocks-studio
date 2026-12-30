import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { PluginList } from './PluginList';
import { PresetCards } from './PresetCards';
import type { PresetCard } from './PresetCards';
import { PresetFiles } from './PresetFiles';
import { fillWords } from '../window/language-files';
import type { PresetActions } from '../window/PresetForms';
import { askBeforeTurningAllOff, askBeforeTurningOff, askBeforeTurningOn } from './toggle-question';
import type { PluginState, ToggleQuestion } from './toggle-question';
import './plugins-screen.css';

/** What Settings hands its Plugins page: the plugins with a settings section, a way to open one, and a way to close Settings. */
export type SettingsLinks = {
  sectionNames: readonly string[];
  openSection: (name: string) => void;
  closeSettings: () => void;
};

/** What the Plugins page in Settings shows, and what it calls when the user changes the preset or a plugin. */
export type PluginsScreenProps = PluginState &
  SettingsLinks & {
    // Plugins with no row, as they need a server and no address is set.
    hiddenPlugins: ReadonlySet<string>;
    presets: readonly PresetCard[];
    // Save as preset and Open preset write and read preset files; the join builds them, since a preset rebuilds the app.
    presetFiles: PresetActions;
    chosenPreset: string;
    // The plugins the preset and the user chose; the Kernel adds their needs.
    chosen: readonly string[];
    // How many plugins are on that the preset doesn't turn on: the user's own changes stay when the preset changes.
    beyondPreset: number;
    choosePreset: (id: string) => void;
    turnOn: (plugins: readonly string[]) => void;
    turnOff: (plugins: readonly string[]) => void;
    resetToPreset: () => void;
  };

// The plugins with a row whose switch is off.
function listOffPlugins({ catalog, on, hiddenPlugins }: PluginsScreenProps): string[] {
  const names = catalog.map((info) => info.name);
  return names.filter((name) => !on.includes(name) && !hiddenPlugins.has(name));
}

// A toggle with nothing to warn about happens at once; any other asks first.
function useToggles(props: PluginsScreenProps) {
  const [question, setQuestion] = useState<ToggleQuestion>();
  function carryOut(toggle: ToggleQuestion): void {
    if (toggle.isTurningOn) props.turnOn(toggle.plugins);
    else props.turnOff(toggle.plugins);
  }
  function toggle(plugin: string): void {
    const isTurningOn = !props.on.includes(plugin);
    const asked = isTurningOn
      ? askBeforeTurningOn(props, plugin)
      : askBeforeTurningOff(props, plugin);
    if (asked === undefined) carryOut({ lines: [], plugins: [plugin], isTurningOn });
    else setQuestion(asked);
  }
  // Every plugin that is off comes on in one change; their needs are among them.
  function turnAllOn(): void {
    carryOut({ lines: [], plugins: listOffPlugins(props), isTurningOn: true });
  }
  function turnAllOff(): void {
    const asked = askBeforeTurningAllOff(props);
    if (asked === undefined) carryOut({ lines: [], plugins: [...props.on], isTurningOn: false });
    else setQuestion(asked);
  }
  function answer(isYes: boolean): void {
    if (isYes && question !== undefined) carryOut(question);
    setQuestion(undefined);
  }
  return { question, toggle, turnAllOn, turnAllOff, answer };
}

type Toggles = ReturnType<typeof useToggles>;

type ToolButtonProps = { icon: IconName; words: string; isDisabled?: boolean; onClick: () => void };

function ToolButton({ icon, words, isDisabled = false, onClick }: ToolButtonProps): ReactNode {
  return (
    <button type="button" className="rbs-with-icon" disabled={isDisabled} onClick={onClick}>
      <Icon name={icon} />
      {words}
    </button>
  );
}

type PluginToolsProps = {
  props: PluginsScreenProps;
  search: string;
  setSearch: (search: string) => void;
  toggles: Toggles;
};

function PluginTools({ props, search, setSearch, toggles }: PluginToolsProps): ReactNode {
  const { findText, on } = props;
  return (
    <div className="rbs-plugin-tools">
      <input
        type="search"
        aria-label={findText('plugins.search')}
        placeholder={findText('plugins.search')}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <div className="rbs-plugin-tool-buttons">
        <ToolButton icon="undo" words={findText('plugins.reset')} onClick={props.resetToPreset} />
        {props.beyondPreset > 0 && (
          <p className="rbs-plugins-beyond">
            {fillWords(findText('plugins.beyondPreset'), { count: String(props.beyondPreset) })}
          </p>
        )}
        <ToolButton
          icon="plus"
          words={findText('plugins.turnAllOn')}
          isDisabled={listOffPlugins(props).length === 0}
          onClick={toggles.turnAllOn}
        />
        <ToolButton
          icon="minus"
          words={findText('plugins.turnAllOff')}
          isDisabled={on.length === 0}
          onClick={toggles.turnAllOff}
        />
      </div>
    </div>
  );
}

type ToggleDialogProps = {
  question: ToggleQuestion;
  findText: PluginsScreenProps['findText'];
  answer: (isYes: boolean) => void;
};

function ToggleDialog({ question, findText, answer }: ToggleDialogProps): ReactNode {
  const turn = question.isTurningOn ? 'turnOn' : 'turnOff';
  return (
    <DialogBox
      role="alertdialog"
      title={findText(`plugins.${turn}Title`)}
      confirm={{
        words: findText(`plugins.${turn}`),
        press: () => {
          answer(true);
        },
      }}
      cancel={{
        words: findText('plugins.cancel'),
        press: () => {
          answer(false);
        },
      }}
    >
      {question.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </DialogBox>
  );
}

/** The Plugins page in Settings: What you make as preset cards and preset files, then every plugin by group with an on/off switch. */
export function PluginsScreen(props: PluginsScreenProps): ReactNode {
  const { findText } = props;
  const [search, setSearch] = useState('');
  const toggles = useToggles(props);
  const { question } = toggles;
  return (
    <div className="rbs-plugins-screen">
      <PresetCards
        legend={findText('window.settings.whatYouMake.label')}
        help={findText('window.settings.whatYouMake.help')}
        presets={props.presets}
        chosen={props.chosenPreset}
        choose={props.choosePreset}
      />
      <PresetFiles
        presetFiles={props.presetFiles}
        findText={findText}
        closeSettings={props.closeSettings}
      />
      <p className="rbs-settings-intro">{findText('window.settings.pluginsIntro')}</p>
      <PluginTools props={props} search={search} setSearch={setSearch} toggles={toggles} />
      {question !== undefined && (
        <ToggleDialog question={question} findText={findText} answer={toggles.answer} />
      )}
      <PluginList
        state={props}
        hiddenPlugins={props.hiddenPlugins}
        chosen={props.chosen}
        search={search}
        toggle={toggles.toggle}
        sectionNames={props.sectionNames}
        openSection={props.openSection}
      />
    </div>
  );
}
