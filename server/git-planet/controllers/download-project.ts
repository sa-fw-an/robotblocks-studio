import type { Request, Response } from 'express';
import { getGitHost } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';
import { statusOf } from '../lib/http-error.ts';
import { logError } from '../lib/log-error.ts';
import { sendRead } from '../lib/send-read.ts';

/** GET /download/:repoName: the project repo as a zip file, and one more download counted. */
export async function handleDownloadProject(req: Request, res: Response): Promise<void> {
  const repoName = req.params.repoName;
  if (typeof repoName !== 'string' || repoName === '') {
    res.status(400).json({ message: 'Invalid repoName' });
    return;
  }
  try {
    const zip = await getGitHost().downloadZip(repoName);
    getDb()
      .prepare('UPDATE projects SET downloads = downloads + 1 WHERE repoName = ?')
      .run(repoName);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${repoName}.zip"`);
    sendRead(res, zip);
  } catch (error) {
    logError('handleDownloadProject', error);
    if (statusOf(error) === 404) {
      res.status(404).json({ message: 'Project not found on GitHub' });
      return;
    }
    res.status(500).json({ message: 'Internal Server Error' });
  }
}
