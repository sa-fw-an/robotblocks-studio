import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { DialogBox, Icon, IconButton, useFocusReturn } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { PluginList } from './PluginList';
import { PresetCards } from './PresetCards';
import type { PresetCard } from './PresetCards';
import { askBeforeTurningAllOff, askBeforeTurningOff, askBeforeTurningOn } from './toggle-question';
import type { PluginState, ToggleQuestion } from './toggle-question';
import './plugins-screen.css';

/** What the Plugins screen shows, and what it calls when the user changes the preset or a plugin (09 §5.1). */
export type PluginsScreenProps = PluginState & {
  presets: readonly PresetCard[];
  chosenPreset: string;
  // The plugins the preset and the user chose; the Kernel adds their needs (03 §8.1).
  chosen: readonly string[];
  choosePreset: (id: string) => void;
  turnOn: (plugins: readonly string[]) => void;
  turnOff: (plugins: readonly string[]) => void;
  resetToPreset: () => void;
  close: () => void;
};

// A toggle with nothing to warn about happens at once; any other asks first (03 §11.1).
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
  // Every plugin that is off comes on in one change; their needs are among them (09 §5.1).
  function turnAllOn(): void {
    const off = props.catalog.map((info) => info.name).filter((name) => !props.on.includes(name));
    carryOut({ lines: [], plugins: off, isTurningOn: true });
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

function PluginsHeader({ titleId, props }: { titleId: string; props: PluginsScreenProps }) {
  return (
    <div className="rbs-dialog-header">
      <h2 id={titleId}>{props.findText('plugins.title')}</h2>
      <IconButton icon="close" label={props.findText('plugins.close')} onClick={props.close} />
    </div>
  );
}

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
  const { findText, catalog, on } = props;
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
        <ToolButton
          icon="plus"
          words={findText('plugins.turnAllOn')}
          isDisabled={on.length === catalog.length}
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

// It takes focus when it opens, like every dialog, so Escape reaches it, and gives it back on close (09 §13.1).
function useScreenFocus() {
  const screenRef = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useEffect(() => {
    screenRef.current?.focus();
  }, []);
  return screenRef;
}

// Not modal, so the toolbar's Stop still works while it is open (09 §5).
function closeOnEscape(event: KeyboardEvent, close: () => void): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  close();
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

/** The Plugins and presets screen: preset cards on top, then every plugin with an on/off switch (09 §5.1). */
export function PluginsScreen(props: PluginsScreenProps): ReactNode {
  const { findText } = props;
  const titleId = useId();
  const [search, setSearch] = useState('');
  const toggles = useToggles(props);
  const { question } = toggles;
  const screenRef = useScreenFocus();
  return (
    <div
      ref={screenRef}
      tabIndex={-1}
      className="rbs-dialog rbs-plugins-screen"
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        closeOnEscape(event, props.close);
      }}
    >
      <PluginsHeader titleId={titleId} props={props} />
      <PresetCards
        legend={findText('plugins.presets')}
        presets={props.presets}
        chosen={props.chosenPreset}
        choose={props.choosePreset}
      />
      <h3>{findText('plugins.pluginList')}</h3>
      <PluginTools props={props} search={search} setSearch={setSearch} toggles={toggles} />
      {question !== undefined && (
        <ToggleDialog question={question} findText={findText} answer={toggles.answer} />
      )}
      <PluginList state={props} chosen={props.chosen} search={search} toggle={toggles.toggle} />
    </div>
  );
}
