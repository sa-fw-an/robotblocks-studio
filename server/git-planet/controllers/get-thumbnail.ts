import type { Request, Response } from 'express';
import { statusOf } from '../lib/http-error.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { getDb } from '../lib/db.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';

const ETAG_LENGTH = 16;

// The ETag changes with the picture, so a browser that has this one gets a short 304 instead.
function sendImage(req: Request, res: Response, image: Buffer, etag: string): void {
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  // Every picture was checked to be a PNG when it was kept.
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('ETag', etag);
  // Kept for a short while only, and by no proxy, since the project may be hidden at any time.
  res.setHeader('Cache-Control', 'private, max-age=300');
  sendRead(res, image);
}

// Its owner may have shared it again with nothing drawn, which leaves an old picture in the repo.
function isPictureOff(repoName: string): boolean {
  const row = getDb().prepare('SELECT hasThumbnail FROM projects WHERE repoName = ?').get(repoName);
  return row?.hasThumbnail === 0;
}

/** GET /thumbnail/:repoName: the project's thumbnail.png from its repo. */
export async function handleGetThumbnail(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.params, 'repoName');
  if (!repoName) {
    res.status(400).json({ message: 'Invalid repoName' });
    return;
  }
  if (isPictureOff(repoName)) {
    res.status(404).json({ message: 'Thumbnail not found' });
    return;
  }
  try {
    const file = await getGitHost().getFile(repoName, 'thumbnail.png');
    sendImage(
      req,
      res,
      Buffer.from(file.base64, 'base64'),
      `"github-${file.sha.slice(0, ETAG_LENGTH)}"`,
    );
  } catch (error) {
    if (statusOf(error) === 404) {
      res.status(404).json({ message: 'Thumbnail not found' });
      return;
    }
    answerFailure(res, 'handleGetThumbnail', error, 'Internal Server Error');
  }
}
