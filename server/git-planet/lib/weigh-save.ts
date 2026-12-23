import type { Request } from 'express';
import { getGitHost } from './choose-git-host.ts';
import { textField } from './request-fields.ts';

// Each route says which field its handler reads. Guessing among several would let a caller hide a big save
// behind a small one.

/** Weighs the save in `field` of a call's body. */
export function weighSent(field: 'projectData' | 'updatedProjectData') {
  return (req: Request) => Buffer.byteLength(textField(req.body, field) ?? '');
}

/** Weighs the newest save of the project that `field` of a call's body names. */
export function weighSource(field: 'repositoryName' | 'sourceRepo') {
  return (req: Request) => getGitHost().saveBytes(textField(req.body, field) ?? '');
}

/** Weighs the newest save of the project in `?repoName=`. */
export function weighNewest(req: Request): Promise<number> {
  return getGitHost().saveBytes(textField(req.query, 'repoName') ?? '');
}

/** Weighs the save of the project in `?repoName=` at the version in `?sha=`. */
export function weighVersion(req: Request): Promise<number> {
  const repo = textField(req.query, 'repoName') ?? '';
  return getGitHost().saveBytes(repo, textField(req.query, 'sha'));
}

/** Weighs the newest save of the project named in the path. */
export function weighDownload(req: Request): Promise<number> {
  return getGitHost().saveBytes(textField(req.params, 'repoName') ?? '');
}

/** The bytes of all the saves offered to a project. An offer of unknown size counts as the biggest. */
export async function weighOffers(req: Request): Promise<number> {
  const offers = await getGitHost().listOpenPulls(textField(req.query, 'repo') ?? '');
  return offers.reduce((total, offer) => total + (offer.bytes ?? Infinity), 0);
}
