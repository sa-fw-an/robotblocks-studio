import { base64ToBytes, bytesToBase64, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ProjectAsset, WaitingStep } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { Seat } from './read-answers';
import { callRooms } from './room-calls';

type FileParts = { api: PluginApi; server: ServerCheckService };

/** With these answers the next file may still go: it can be smaller. */
export const NO_SPACE_ERRORS = ['too-big', 'server-full'];

/** Sends the pictures and sounds the others need. Gives the server's error when one could not be sent. */
export async function sendFiles(
  { api, server }: FileParts,
  seat: Seat,
  assets: readonly ProjectAsset[],
): Promise<string | undefined> {
  const { room, member, key } = seat;
  let problem: string | undefined;
  for (const asset of assets) {
    const bytes = await api.assets.read(asset);
    // A file this browser lacks shows as missing for everyone, as it does here.
    if (bytes === undefined) continue;
    const body = { member, key, hash: asset.hash, data: bytesToBase64(bytes) };
    const answer = await callRooms(server, `/${room}/assets`, body);
    if (answer.isOk) continue;
    problem = answer.error;
    if (!NO_SPACE_ERRORS.includes(problem)) return problem;
  }
  return problem;
}

function readData(value: unknown): Uint8Array | undefined {
  const answer = value as PlainValue;
  if (typeof answer !== 'object' || answer === null || !isPlainObject(answer)) return undefined;
  if (typeof answer.data !== 'string') return undefined;
  try {
    return base64ToBytes(answer.data);
  } catch {
    // Not base64: as good as no file.
    return undefined;
  }
}

/** Fetches the pictures and sounds this browser lacks. One that can't be fetched shows as a missing file. */
export async function fetchFiles(
  { api, server }: FileParts,
  seat: Seat,
  assets: readonly ProjectAsset[],
): Promise<void> {
  const query = new URLSearchParams({ member: seat.member, key: seat.key }).toString();
  for (const { hash, name, type, ...asset } of assets) {
    if ((await api.assets.read({ hash, name, type, ...asset })) !== undefined) continue;
    const path = `/${seat.room}/assets/${encodeURIComponent(hash)}?${query}`;
    const answer = await callRooms(server, path);
    const bytes = answer.isOk ? readData(answer.value) : undefined;
    // The browser may refuse a file it doesn't know, or be full: the block then says the file is missing.
    if (bytes !== undefined) await api.assets.store({ name, type, bytes }).catch(() => undefined);
  }
}

/** The files these waiting steps add. */
export function filesIn(steps: readonly WaitingStep[]): ProjectAsset[] {
  return steps.flatMap(({ step }) =>
    step.changes.flatMap((change) => (change.kind === 'addAsset' ? [change.asset] : [])),
  );
}
