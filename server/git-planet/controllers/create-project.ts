import type { Request, Response } from 'express';
import { fieldOf } from '../../json.ts';
import { getDb } from '../lib/db.ts';
import { getRepoName } from '../lib/get-repo-name.ts';
import { createMetaData, generateKey, hashKey } from '../lib/hash.ts';
import { logError } from '../lib/log-error.ts';
import { textField, textOrDefault } from '../lib/request-fields.ts';
import { createRepo } from '../services/create-repo.ts';

const PNG_DATA_URL = /^data:image\/png;base64,/;

function readCreateBody(body: unknown) {
  const repoName = textOrDefault(body, 'repoName', new Date().toISOString());
  const thumbnail = textField(body, 'thumbnail') ?? textField(body, 'ProjectImage');
  return {
    repoName,
    theme: textOrDefault(body, 'theme', 'default'),
    description: textField(body, 'description') || 'RobotBlocks Studio project',
    projectName: textOrDefault(body, 'projectName', repoName).trim(),
    creatorName: textField(body, 'creatorName') ?? '',
    thumbnailDataUrl:
      thumbnail !== undefined && PNG_DATA_URL.test(thumbnail) ? thumbnail : undefined,
  };
}

// The row stays hidden (visible = 0) until its owner publishes it.
function insertProjectRow(
  repository: string,
  fields: ReturnType<typeof readCreateBody>,
  hashedKey: string,
) {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO projects
        (repoName, projectName, description, theme, creatorName, createdAt, updatedAt,
         likes, downloads, hasThumbnail, visible, hashedKey)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0, ?)`,
    )
    .run(
      repository,
      fields.projectName,
      fields.description,
      fields.theme,
      fields.creatorName,
      now,
      now,
      fields.thumbnailDataUrl === undefined ? 0 : 1,
      hashedKey,
    );
}

/** POST /create: makes a project repo from `projectData`, and answers its name and its secret owner key. */
export async function handleCreateProject(req: Request, res: Response): Promise<void> {
  const projectData = fieldOf(req.body, 'projectData');
  if (projectData === undefined || projectData === null || projectData === '') {
    res.status(400).json({ message: 'projectData is required' });
    return;
  }
  const fields = readCreateBody(req.body);
  const key = generateKey();
  const hashedKey = hashKey(key);
  const metadata = createMetaData(hashedKey, fields.theme, fields.projectName, fields.creatorName);
  const safeName = fields.repoName.trim().replace(/[^a-zA-Z0-9._-]/g, '-');
  try {
    const repoUrl = await createRepo(safeName, projectData, metadata, fields);
    const repository = getRepoName(repoUrl);
    insertProjectRow(repository, fields, hashedKey);
    res.json({ success: true, key, repository });
  } catch (error) {
    logError('handleCreateProject', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
}
