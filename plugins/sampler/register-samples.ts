import type { PluginApi, ProjectAsset } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { readSamples } from './read-samples';
import type { Sample } from './read-samples';

// One address per sound file, by its content, so the sound service fetches each file once.
const fileAddresses = new Map<string, string>();
// What each instrument was last added as. Adding one again makes the sound service load it again.
let added = new Map<string, string>();

/** Forgets what was added, for a fresh start with a fresh sound service. */
export function forgetAddedSamples(): void {
  added = new Map();
}

/** Lets go of every sound file's address, as when another project opens or the plugin stops. */
export function forgetFileAddresses(): void {
  for (const address of fileAddresses.values()) URL.revokeObjectURL(address);
  fileAddresses.clear();
}

// The sound service loads recordings by address, so the file's bytes get a `blob:` address in this page.
async function addressOf(api: PluginApi, asset: ProjectAsset): Promise<string | undefined> {
  const known = fileAddresses.get(asset.hash);
  if (known !== undefined) return known;
  const bytes = await api.assets.read(asset);
  if (bytes === undefined) return undefined;
  // A copy, because a Blob takes only bytes kept in a plain ArrayBuffer.
  const address = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: asset.type }));
  fileAddresses.set(asset.hash, address);
  return address;
}

async function registerOne(api: PluginApi, sample: Sample): Promise<void> {
  if (sample.asset === undefined) return;
  const url = await addressOf(api, sample.asset);
  // A file missing from this browser plays the sound service's simple synth, like any failed file.
  if (url === undefined) return;
  const note = `${sample.pitch}${String(sample.octave)}`;
  const recordings = [{ url, note, cents: sample.cents }];
  const sourceText = JSON.stringify(recordings);
  if (added.get(sample.instrument) === sourceText) return;
  api.services.get<SoundService>('sound').registerInstrument(sample.instrument, {
    kind: 'sample',
    recordings,
  });
  added.set(sample.instrument, sourceText);
}

/** Adds each sample-instrument block's sound to the sound service as a sampled instrument, and gives back their names. */
export async function registerSamples(api: PluginApi): Promise<string[]> {
  const samples = readSamples(api.program.read());
  await Promise.all(samples.map((sample) => registerOne(api, sample)));
  return samples.map((sample) => sample.instrument);
}
