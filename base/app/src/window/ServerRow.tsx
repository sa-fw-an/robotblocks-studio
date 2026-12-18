import { useId, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { ServerConnection } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { AppWindowProps } from './app-window-props';
import { fillWords } from './language-files';
import type { UserSettings } from './user-settings';

const ADDRESS_SETTING = 'app.serverAddress';
const WEB_PROTOCOLS = ['http:', 'https:'];

type PluginSwitches = AppWindowProps['pluginSwitches'];

/** What the row shows: the connection to the server, or that the typed address is not a web address. */
type RowState = ServerConnection | { kind: 'badAddress' };

type ServerRowProps = {
  userSettings: UserSettings;
  pluginSwitches: PluginSwitches;
  serverConnection: AppWindowProps['serverConnection'];
  findText: FindText;
};

// A feature by the titles of the plugins that use it, like Planet; a feature no plugin uses keeps its own name.
function featureNames(
  features: readonly string[],
  { list }: PluginSwitches,
  findText: FindText,
): string {
  const names = features.flatMap((feature) => {
    const users = list.filter((entry) => entry.info.serverFeature === feature);
    return users.length === 0 ? [feature] : users.map((entry) => findText(entry.info.title));
  });
  return names.join(', ');
}

function statusWords(state: RowState, props: ServerRowProps): string {
  const words = (key: string) => props.findText(`window.settings.server.${key}`);
  if (state.kind !== 'connected') return words(state.kind);
  if (state.features.length === 0) return words('offersNothing');
  const features = featureNames(state.features, props.pluginSwitches, props.findText);
  return fillWords(words('connected'), { features });
}

// The plugins that are off but need a feature the server offers.
function pluginsToTurnOn(features: readonly string[], { list }: PluginSwitches) {
  return list.filter(
    (entry) =>
      !entry.isOn &&
      entry.info.serverFeature !== undefined &&
      features.includes(entry.info.serverFeature),
  );
}

type TurnOnProps = ServerRowProps & { state: RowState };

// Shown only once connected to a server that offers something; pressable while a plugin it would turn on is off.
function TurnOnButton({ state, pluginSwitches, findText }: TurnOnProps): ReactNode {
  if (state.kind !== 'connected' || state.features.length === 0) return null;
  const plugins = pluginsToTurnOn(state.features, pluginSwitches);
  const titles = plugins.map((entry) => findText(entry.info.title)).join(', ');
  return (
    <button
      type="button"
      className="rbs-server-turn-on"
      disabled={plugins.length === 0}
      onClick={() => {
        pluginSwitches.turnOn(plugins.map((entry) => entry.info.name));
      }}
    >
      {plugins.length === 0
        ? findText('window.settings.server.allOn')
        : fillWords(findText('window.settings.server.turnOn'), { plugins: titles })}
    </button>
  );
}

// Typed by a person, so it is checked: only a plain web address, without its own query, counts.
function isWebAddress(typed: string): boolean {
  const trimmed = typed.trim();
  if (!URL.canParse(trimmed)) return false;
  const url = new URL(trimmed);
  return WEB_PROTOCOLS.includes(url.protocol) && url.search === '' && url.hash === '';
}

// The dot before the words: green when connected, red for a problem, grey while working on your own or connecting.
function statusLook(state: RowState): string | undefined {
  if (state.kind === 'connected') return 'good';
  if (state.kind === 'lost' || state.kind === 'badAddress') return 'problem';
  return undefined;
}

type AddressFieldProps = {
  address: string;
  helpId: string;
  words: (key: string) => string;
  onType: (typed: string) => void;
};

// The address box. A changed address connects by itself, so there is nothing to press.
function AddressField({ address, helpId, words, onType }: AddressFieldProps): ReactNode {
  const fieldId = useId();
  return (
    <>
      <label htmlFor={fieldId} className="rbs-setting-name">
        {words('label')}
      </label>
      <span id={helpId} className="rbs-setting-help">
        {words('help')}
      </span>
      <input
        id={fieldId}
        type="url"
        inputMode="url"
        aria-describedby={helpId}
        placeholder={words('example')}
        value={address}
        onChange={(event) => {
          onType(event.target.value);
        }}
      />
    </>
  );
}

/** Settings' server address: type it, see the connection live, then turn on the plugins that need what the server offers. */
export function ServerRow(props: ServerRowProps): ReactNode {
  const { userSettings, serverConnection, findText } = props;
  const helpId = useId();
  const stored = useSyncExternalStore(userSettings.subscribe, userSettings.read)[ADDRESS_SETTING];
  const address = typeof stored === 'string' ? stored : '';
  const connection = useSyncExternalStore(
    serverConnection.watchConnection,
    serverConnection.connection,
  );
  const isBadAddress = address.trim() !== '' && !isWebAddress(address);
  const state: RowState = isBadAddress ? { kind: 'badAddress' } : connection;
  return (
    <div className="rbs-setting-row rbs-server-row">
      <AddressField
        address={address}
        helpId={helpId}
        words={(key) => findText(`window.settings.server.${key}`)}
        onType={(typed) => {
          void userSettings.change(ADDRESS_SETTING, typed);
        }}
      />
      <p role="status" className="rbs-server-status" data-look={statusLook(state)}>
        {statusWords(state, props)}
      </p>
      <TurnOnButton {...props} state={state} />
    </div>
  );
}
