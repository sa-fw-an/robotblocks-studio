import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';
import { getRepoName } from '../lib/get-repo-name.ts';
import { parsePagination } from '../lib/pagination.ts';
import { getRepoJson } from '../lib/repo-file.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { isOwnerKey } from '../middleware/verify-owner.ts';
import { getMakerProjects } from '../services/get-all-repos.ts';
import { PUBLIC_PROJECT_COLUMNS } from '../services/project-columns.ts';
import { ownerOf, setOwner } from '../services/project-owners.ts';
import type { SignedIn } from '../services/sessions.ts';
import { toUsername } from '../lib/account-rules.ts';

const MOST_LISTED = 1000;

/** GET /mine: every project of the account, hidden ones too, last changed first, with what each was remixed from, that
 * one's title while it is shared, and how many offers wait. */
export function handleGetMine(_req: Request, res: Response, { accountId }: SignedIn): void {
  const data = getDb()
    .prepare(
      `SELECT ${PUBLIC_PROJECT_COLUMNS}, remixedFrom,
         COALESCE((SELECT source.projectName FROM projects AS source
           WHERE source.repoName = remixedFrom AND source.visible = 1), '') AS remixedTitle,
         COALESCE((SELECT offers FROM open_offers WHERE open_offers.repoName = projects.repoName), 0) AS offers
       FROM projects
       JOIN project_owners ON project_owners.repoName = projects.repoName
       WHERE accountId = ? ORDER BY updatedAt DESC LIMIT ?`,
    )
    .all(accountId, MOST_LISTED);
  sendRead(res, { data });
}

/** GET /maker/:username?page=&limit=: one page of the projects an account published. */
export function handleGetMaker(req: Request, res: Response): void {
  const pagination = parsePagination(textField(req.query, 'page'), textField(req.query, 'limit'));
  sendRead(res, getMakerProjects(toUsername(textField(req.params, 'username') ?? ''), pagination));
}

async function findSource(repoName: string): Promise<string> {
  const meta = await getRepoJson(getGitHost(), repoName, 'metaData.json');
  const forkedFrom = fieldOf(meta, 'forkedFrom');
  return typeof forkedFrom === 'string' ? getRepoName(forkedFrom) : '';
}

/** POST /claim: makes a project from before accounts the account's own, for its owner key. The key stops working. */
export async function handleClaim(req: Request, res: Response, account: SignedIn): Promise<void> {
  const repoName = textField(req.body, 'repoName') ?? '';
  const { accountId, username } = account;
  try {
    // Asked again after an answer that got lost.
    if (ownerOf(repoName) === accountId) {
      res.json({ success: true });
      return;
    }
    const canClaim =
      ownerOf(repoName) === undefined && isOwnerKey(repoName, textField(req.body, 'key') ?? '');
    // Reading where it came from takes a moment, and someone else with the key may have been first.
    if (!canClaim || !setOwner({ repoName, accountId, remixedFrom: await findSource(repoName) })) {
      res.status(403).json({ error: 'Invalid key, permission denied' });
      return;
    }
    getDb()
      .prepare('UPDATE projects SET creatorName = ? WHERE repoName = ?')
      .run(username, repoName);
    res.json({ success: true });
  } catch (error) {
    answerFailure(res, 'handleClaim', error, 'Could not claim the project');
  }
}
