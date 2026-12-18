import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { IconName, PluginApi, ToolAction } from '@rbs/plugin-api';
import type { MusicTuningService } from '../music/services';
import type { TemperamentChoice } from './temperament-blocks';
import type { ShownTemperament } from './temperament-steps';
import { exactText } from './use-custom-edits';

type Naming = 'newTemperament' | 'renameTemperament';

type NamedSetup = {
  api: PluginApi;
  choice: TemperamentChoice;
  shown: ShownTemperament;
  change: (choice: TemperamentChoice) => void;
};

type NameDialogProps = {
  api: PluginApi;
  naming: Naming;
  startName: string;
  isRefused: boolean;
  confirm: (typed: string) => void;
  cancel: () => void;
};

// Asks for the temperament's name, and says so when music can't take it.
function NameDialog({ api, naming, startName, isRefused, confirm, cancel }: NameDialogProps) {
  const [typed, setTyped] = useState(startName);
  return (
    <DialogBox
      role="dialog"
      title={api.text.find(`${naming}.title`)}
      confirm={{
        words: api.text.find(`${naming}.confirm`),
        press: () => {
          confirm(typed);
        },
      }}
      cancel={{ words: api.text.find('cancel'), press: cancel }}
    >
      <label className="rbs-tool-field">
        {api.text.find('temperamentName')}
        <input
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
      </label>
      <p role="alert" className="temperament-problem">
        {isRefused ? api.text.find('nameRefused') : ''}
      </p>
    </DialogBox>
  );
}

function changesFor(
  naming: Naming,
  name: string,
  { choice, shown }: NamedSetup,
  tuning: MusicTuningService,
) {
  if (naming === 'renameTemperament') return tuning.renameTemperamentChanges(choice.name, name);
  // Made from the temperament shown, changes held in the preview included.
  const custom = { ratios: shown.steps.map(exactText), octave: exactText(shown.octave) };
  return tuning.newTemperamentChanges(name, custom);
}

function namingAction(
  api: PluginApi,
  { name, icon, isDisabled }: { name: Naming; icon: IconName; isDisabled: boolean },
  open: (naming: Naming) => void,
): ToolAction {
  return {
    name,
    label: api.text.find(`${name}.action`),
    icon,
    isDisabled,
    act: () => {
      open(name);
    },
  };
}

// Which name is asked for, whether music refused the last one typed, and what the dialog's answers do.
function useNaming(setup: NamedSetup) {
  const { api, choice, change } = setup;
  const [naming, setNaming] = useState<Naming | undefined>(undefined);
  const [isRefused, setIsRefused] = useState(false);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const open = (opened: Naming) => {
    setNaming(opened);
    setIsRefused(false);
  };
  const confirm = (opened: Naming, typed: string) => {
    const name = typed.trim();
    const changes = changesFor(opened, name, setup, tuning);
    if (changes === undefined) {
      setIsRefused(true);
      return;
    }
    api.program.apply({ label: `temperament.steps.${opened}`, source: 'tool', changes, focus: [] });
    setNaming(undefined);
    change({ ...choice, name });
  };
  const close = () => {
    setNaming(undefined);
  };
  return { naming, isRefused, open, confirm, close };
}

/** New temperament and Rename: two ⋯ menu actions, and the dialog that asks for the name. Each is one edit step. */
export function useNamedActions(setup: NamedSetup) {
  const { api, choice } = setup;
  const { naming, isRefused, open, confirm, close } = useNaming(setup);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const isNamed = tuning.namedTemperaments().includes(choice.name);
  const dialog: ReactNode = naming !== undefined && (
    <NameDialog
      api={api}
      naming={naming}
      startName={naming === 'renameTemperament' ? choice.name : ''}
      isRefused={isRefused}
      confirm={(typed) => {
        confirm(naming, typed);
      }}
      cancel={close}
    />
  );
  return {
    newAction: namingAction(api, { name: 'newTemperament', icon: 'plus', isDisabled: false }, open),
    renameAction: namingAction(
      api,
      { name: 'renameTemperament', icon: 'pen', isDisabled: !isNamed },
      open,
    ),
    dialog,
  };
}
