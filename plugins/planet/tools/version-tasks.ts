import type { SavePointsRestoreService } from '../../save-points/services';
import { base64ToBytes, bytesToBase64 } from '../base64';
import { openFetched } from '../planet-actions';
import { fetchVersionFile, saveMoment } from '../planet-calls';
import type { MyProject } from '../planet-memory';
import type { TaskParts } from './planet-tasks';

/** What the person typed in Save this moment, and the picture it made. */
export type MomentForm = { message: string; thumbnail: string | null };

/** Save this moment: sends the open project as the next version of the project of mine that tracks it. */
export async function saveMomentTask(
  { api, server, planet }: TaskParts,
  form: MomentForm,
  target: MyProject,
) {
  const project = api.program.read();
  const file = bytesToBase64(await api.files.saveFile());
  const moment = { message: form.message.trim(), file, thumbnail: form.thumbnail };
  const answer = await saveMoment(server, target, moment);
  if (!answer.isOk) return answer.problem;
  planet.markSaved(project);
  return 'done.momentSaved';
}

/** Opens one saved version the way Open a file… does: the app asks whether to replace or merge. */
export async function openVersionTask(
  { api, server }: TaskParts,
  target: MyProject,
  version: number,
) {
  const file = await fetchVersionFile(server, target.id, version);
  return (await openFetched(api, file, target.title)) ?? 'done.opened';
}

/** Go back to this version: puts it in place of the open project in one edit step, so Undo brings the work back. */
export async function goBackTask(
  { api, server, planet }: TaskParts,
  target: MyProject,
  version: number,
) {
  const restore = api.services.find<SavePointsRestoreService>('save-points.restore');
  if (restore === undefined) return 'problems.noGoingBack';
  const file = await fetchVersionFile(server, target.id, version);
  if (!file.isOk) return file.problem;
  const problem = await restore.restore(base64ToBytes(file.value));
  if (problem !== undefined) return 'problems.badVersion';
  planet.markSaved(api.program.read());
  return 'done.wentBack';
}
