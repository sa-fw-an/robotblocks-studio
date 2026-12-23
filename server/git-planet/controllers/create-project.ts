import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { getDb, runInTransaction } from '../lib/db.ts';
import { getRepoName } from '../lib/get-repo-name.ts';
import { createMetaData } from '../lib/hash.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { readPicture } from '../lib/picture-check.ts';
import { repoNameFrom } from '../lib/repo-name-from.ts';
import { textField, textOrDefault } from '../lib/request-fields.ts';
import { createRepo } from '../services/create-repo.ts';
import { setOwner } from '../services/project-owners.ts';
import { orUndoRepo } from '../services/undo-new-repo.ts';
import type { SignedIn } from '../services/sessions.ts';

function readCreateBody(body: unknown) {
  const repoName = textOrDefault(body, 'repoName', new Date().toISOString());
  const thumbnail = textField(body, 'thumbnail') ?? textField(body, 'ProjectImage');
  return {
    repoName,
    theme: textOrDefault(body, 'theme', 'default'),
    description: textField(body, 'description') || 'RobotBlocks Studio project',
    projectName: textOrDefault(body, 'projectName', repoName).trim(),
    thumbnail: readPicture(thumbnail),
  };
}

// A project whose repo is gone still keeps its name, so a new one gets a random ending.
function freeRepoName(words: string): string {
  const name = repoNameFrom(words);
  const row = getDb().prepare('SELECT 1 FROM projects WHERE repoName = ?').get(name);
  return row === undefined ? name : `${name}-${randomUUID()}`;
}

// The row stays hidden (visible = 0) until its owner publishes it. It never takes the place of another's row.
function insertProjectRow(
  repository: string,
  fields: ReturnType<typeof readCreateBody>,
  maker: string,
) {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO projects
        (repoName, projectName, description, theme, creatorName, createdAt, updatedAt,
         likes, downloads, hasThumbnail, visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0)`,
    )
    .run(
      repository,
      fields.projectName,
      fields.description,
      fields.theme,
      maker,
      now,
      now,
      fields.thumbnail === undefined ? 0 : 1,
    );
}

/** POST /create: makes a project repo from `projectData`, owned by the account, and answers its name. */
export async function handleCreateProject(
  req: Request,
  res: Response,
  { accountId, username }: SignedIn,
): Promise<void> {
  const projectData = textField(req.body, 'projectData');
  if (!projectData) {
    res.status(400).json({ message: 'projectData is required' });
    return;
  }
  const fields = readCreateBody(req.body);
  const metadata = createMetaData(fields.theme, fields.projectName);
  try {
    const repoUrl = await createRepo(freeRepoName(fields.repoName), projectData, metadata, fields);
    const repository = getRepoName(repoUrl);
    // This fails too when the account was deleted meanwhile.
    await orUndoRepo(repository, () => {
      runInTransaction(getDb(), () => {
        insertProjectRow(repository, fields, username);
        setOwner({ repoName: repository, accountId, remixedFrom: '' });
      });
    });
    res.json({ success: true, repository });
  } catch (error) {
    answerFailure(res, 'handleCreateProject', error, 'Failed to create project');
  }
}
