import type { Request } from 'express';
import { getGitHost } from './choose-git-host.ts';
import { textField } from './request-fields.ts';

/** The bytes of the save in a call's body. */
export function weighSent(req: Request): number {
  const save = textField(req.body, 'projectData') ?? textField(req.body, 'updatedProjectData');
  return Buffer.byteLength(save ?? '');
}

/** The bytes of the save a copy starts from. */
export function weighSource(req: Request): Promise<number> {
  const source = textField(req.body, 'repositoryName') ?? textField(req.body, 'sourceRepo');
  return getGitHost().saveBytes(source ?? '');
}

/** The bytes of the save a reader asks for, now or at one version. */
export function weighRead(req: Request): Promise<number> {
  const repo = textField(req.query, 'repoName') ?? textField(req.params, 'repoName');
  return getGitHost().saveBytes(repo ?? '', textField(req.query, 'sha'));
}

/** The bytes of all the saves offered to a project. An offer of unknown size counts as the biggest. */
export async function weighOffers(req: Request): Promise<number> {
  const offers = await getGitHost().listOpenPulls(textField(req.query, 'repo') ?? '');
  return offers.reduce((total, offer) => total + (offer.bytes ?? Infinity), 0);
}
