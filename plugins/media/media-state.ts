import { assetIdOf, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ProjectAsset, Value } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { MediaPicture } from './services';

const FULL_VOLUME = 100;

/** What the media plugin keeps between runs: a URL for each added file's bytes, by asset id. */
export type MediaState = {
  urls: Map<string, string>;
  // Only a run that spoke needs the browser's voice stopped.
  hasSpoken: boolean;
};

/** The `media` service, for this plugin's own blocks. */
export type MediaService = {
  // Empty text for no file chosen; undefined when this browser lacks the file's bytes.
  pictureOf(file: Value): MediaPicture | undefined;
  // The instrument that plays a sound file: empty text for no file chosen, undefined when this browser lacks its bytes.
  soundOf(file: Value): string | undefined;
  // The instrument of every sound file this browser has loaded.
  listSounds(): string[];
  // `volume` is 0 to 100. The voice is as loud as the browser makes it when left out.
  speak(at: number, text: string, volume?: number): void;
};

/** Reads a value as a picture; undefined when it isn't one, like a number or text. */
export function readPicture(value: Value): MediaPicture | undefined {
  if (!isPlainObject(value) || typeof value.picture !== 'string') return undefined;
  return { picture: value.picture };
}

// An empty file slot holds `{ asset: '' }`: no file is chosen.
function chosenAssetId(file: PlainValue): string | undefined {
  const assetId = assetIdOf(file);
  return assetId === '' ? undefined : assetId;
}

/** The sound plugin's instrument name for a sound file, which media registers and owns. */
export function soundInstrumentOf(assetId: string): string {
  return `media.file-${assetId}`;
}

// Picture URLs are made from the bytes once; the stage loads a picture by its URL.
async function loadAsset(api: PluginApi, state: MediaState, asset: ProjectAsset): Promise<void> {
  if (state.urls.has(asset.id)) return;
  const bytes = await api.assets.read(asset);
  if (bytes === undefined) return;
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: asset.type }));
  state.urls.set(asset.id, url);
  const sound = api.services.find<SoundService>('sound');
  if (asset.type.startsWith('audio/') && sound !== undefined) {
    sound.registerInstrument(soundInstrumentOf(asset.id), { kind: 'unpitched-sample', url });
  }
}

/** Loads every added file the project's file slots point to, before Play. */
export async function loadProjectFiles(api: PluginApi, state: MediaState): Promise<void> {
  const used = new Set(
    api.program.findSlotValues('file').flatMap((file) => chosenAssetId(file) ?? []),
  );
  const assets = api.program.read().assets.filter((asset) => used.has(asset.id));
  await Promise.all(assets.map((asset) => loadAsset(api, state, asset)));
  const sounds = assets.filter((asset) => asset.type.startsWith('audio/'));
  await api.services
    .find<SoundService>('sound')
    ?.load(sounds.map((asset) => soundInstrumentOf(asset.id)));
}

/** Lets go of every URL made from file bytes. */
export function forgetFiles(state: MediaState): void {
  for (const url of state.urls.values()) URL.revokeObjectURL(url);
  state.urls.clear();
}

// A headless render says nothing, asked at each use so a render never silences a live run.
// It still gives pictures: the stage records them, so a picture export shows what Play shows.
function makeService(api: PluginApi, state: MediaState): MediaService {
  return {
    pictureOf: (file) => {
      const assetId = chosenAssetId(file);
      if (assetId === undefined) return { picture: '' };
      const url = state.urls.get(assetId);
      return url === undefined ? undefined : { picture: url };
    },
    soundOf: (file) => {
      const assetId = chosenAssetId(file);
      if (assetId === undefined) return '';
      return state.urls.has(assetId) ? soundInstrumentOf(assetId) : undefined;
    },
    listSounds: () =>
      api.program
        .read()
        .assets.filter((asset) => asset.type.startsWith('audio/') && state.urls.has(asset.id))
        .map((asset) => soundInstrumentOf(asset.id)),
    speak: (at, text, volume) => {
      if (api.engine.isRendering() || api.time.isSkipped(at)) return;
      state.hasSpoken = true;
      api.time.bookVisual(at, () => {
        const utterance = new SpeechSynthesisUtterance(text);
        // Speak in the app's language, so Spanish words get a Spanish voice.
        utterance.lang = document.documentElement.lang;
        if (volume !== undefined) utterance.volume = volume / FULL_VOLUME;
        speechSynthesis.speak(utterance);
      });
    },
  };
}

// The run hooks get the plugin's `api`, so they find the state by it.
const states = new WeakMap<PluginApi, MediaState>();

export function findMediaState(api: PluginApi): MediaState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The media plugin has not started');
  return state;
}

/** Stop: the browser's voice stops speaking. */
export function stopSpeaking(state: MediaState): void {
  if (state.hasSpoken) speechSynthesis.cancel();
  state.hasSpoken = false;
}

/** Makes the media state and gives the `media` service. Call it once, in `start`. */
export function startMedia(api: PluginApi): MediaState {
  const state: MediaState = { urls: new Map(), hasSpoken: false };
  states.set(api, state);
  api.services.provide('media', makeService(api, state));
  return state;
}
