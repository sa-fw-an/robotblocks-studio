import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';
import { IconButton } from '@rbs/plugin-api';
import { PluginList } from './PluginList';
import { PresetCards } from './PresetCards';
import type { PresetCard } from './PresetCards';
import { QuestionBox } from './QuestionBox';
import { askBeforeTurningOff, askBeforeTurningOn } from './toggle-question';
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
  function answer(isYes: boolean): void {
    if (isYes && question !== undefined) carryOut(question);
    setQuestion(undefined);
  }
  return { question, toggle, answer };
}

function PluginsHeader({ titleId, props }: { titleId: string; props: PluginsScreenProps }) {
  return (
    <div className="rbs-dialog-header">
      <h2 id={titleId}>{props.findText('plugins.title')}</h2>
      <IconButton icon="close" label={props.findText('plugins.close')} onClick={props.close} />
    </div>
  );
}

type PluginToolsProps = {
  props: PluginsScreenProps;
  search: string;
  setSearch: (search: string) => void;
};

function PluginTools({ props, search, setSearch }: PluginToolsProps): ReactNode {
  return (
    <div className="rbs-plugin-tools">
      <input
        type="search"
        aria-label={props.findText('plugins.search')}
        placeholder={props.findText('plugins.search')}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <button type="button" onClick={props.resetToPreset}>
        {props.findText('plugins.reset')}
      </button>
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

/** The Plugins and presets screen: preset cards on top, then every plugin with an on/off switch (09 §5.1). */
export function PluginsScreen(props: PluginsScreenProps): ReactNode {
  const { findText } = props;
  const titleId = useId();
  const [search, setSearch] = useState('');
  const { question, toggle, answer } = useToggles(props);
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
      <PluginTools props={props} search={search} setSearch={setSearch} />
      {question !== undefined && (
        <QuestionBox
          lines={question.lines}
          yesWords={findText('plugins.yes')}
          noWords={findText('plugins.no')}
          answer={answer}
        />
      )}
      <PluginList state={props} chosen={props.chosen} search={search} toggle={toggle} />
    </div>
  );
}
