import type { Request, Response } from 'express';
import { getGitHost } from '../lib/choose-git-host.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { getRepoJson } from '../lib/repo-file.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';

// A shortened sha or another branch could be guessed, and the offers only the owner may read are in the same repo.
const FULL_SHA_OR_MAIN = /^([0-9a-f]{40}|main)$/;

/** GET /getProjectDataAtCommit?repoName=&sha=: the project's projectData.json as it was at that commit. */
export async function handleGetProjectDataWithCommit(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.query, 'repoName');
  const sha = textField(req.query, 'sha');
  if (repoName === undefined || sha === undefined) {
    res.status(400).json({ message: 'Pass a valid reponame' });
    return;
  }
  if (!FULL_SHA_OR_MAIN.test(sha)) {
    res.status(404).json({ message: 'No such version' });
    return;
  }
  try {
    sendRead(res, await getRepoJson(getGitHost(), repoName, 'projectData.json', sha));
  } catch (error) {
    answerFailure(res, 'handleGetProjectDataWithCommit', error, 'Internal error');
  }
}
