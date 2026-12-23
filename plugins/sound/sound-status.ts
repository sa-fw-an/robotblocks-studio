import type { PluginApi } from '@rbs/plugin-api';
import type { SoundOutput } from './sound-output';

/** What the status bar says about sound: nothing, or one of its loading or audio hints. */
type SoundHint = 'none' | 'loading' | 'tapToTurnOn' | 'pausedByDevice';

// "Loading sounds…" shows only when loading takes longer than this.
const LOADING_HINT_DELAY_MILLISECONDS = 300;

type StatusFacts = { isLoading: boolean; isOn: boolean; wasOn: boolean };

/** The sound hint now, a way to hear when it changes, and the facts it is worked out from. */
type SoundStatus = {
  hint: () => SoundHint;
  subscribe: (listener: () => void) => () => void;
  facts: StatusFacts;
  tell(): void;
};

// A piece's view gets only its plugin's `api`, so each started plugin's status is found by its `api`.
const statuses = new WeakMap<PluginApi, SoundStatus>();

function hintFor(facts: StatusFacts): SoundHint {
  if (facts.isLoading) return 'loading';
  if (facts.isOn) return 'none';
  // The system stopped sound that was on, as for a phone call or sleep.
  return facts.wasOn ? 'pausedByDevice' : 'tapToTurnOn';
}

/** Starts following the output's sound state. Call it once, in `start`. */
export function startSoundStatus(api: PluginApi, output: SoundOutput): void {
  const listeners = new Set<() => void>();
  const facts: StatusFacts = { isLoading: false, isOn: output.isUnlocked(), wasOn: false };
  let saidHint = hintFor(facts);
  const status: SoundStatus = {
    facts,
    hint: () => hintFor(facts),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tell() {
      // A new hint is said once through the app's one announcer, so the status bar needs no live region.
      const hint = hintFor(facts);
      if (hint !== saidHint && hint !== 'none') api.announce(`hints.${hint}`);
      saidHint = hint;
      for (const listener of listeners) listener();
    },
  };
  statuses.set(api, status);
  output.onUnlockChange(() => {
    facts.wasOn ||= facts.isOn;
    facts.isOn = output.isUnlocked();
    status.tell();
  });
}

export function findSoundStatus(api: PluginApi): SoundStatus {
  const status = statuses.get(api);
  if (status === undefined) throw new Error('The sound plugin has not started');
  return status;
}

/** Waits for `loading`, saying "Loading sounds…" if it takes a while. */
export async function showWhileLoading<Report>(
  api: PluginApi,
  loading: Promise<Report>,
): Promise<Report> {
  const status = findSoundStatus(api);
  const timer = setTimeout(() => {
    status.facts.isLoading = true;
    status.tell();
  }, LOADING_HINT_DELAY_MILLISECONDS);
  try {
    return await loading;
  } finally {
    clearTimeout(timer);
    status.facts.isLoading = false;
    status.tell();
  }
}
