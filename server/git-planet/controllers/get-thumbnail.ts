import type { Request, Response } from 'express';
import { statusOf } from '../lib/http-error.ts';
import { logError } from '../lib/log-error.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { textField } from '../lib/request-fields.ts';

const ETAG_LENGTH = 16;

/** The picture type, read from the first bytes of the picture. */
function detectMimeType(image: Buffer): string {
  const startsWith = (bytes: number[], at = 0) =>
    bytes.every((byte, index) => image[at + index] === byte);
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (startsWith([0xff, 0xd8])) return 'image/jpeg';
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8))
    return 'image/webp';
  if (startsWith([0x47, 0x49, 0x46])) return 'image/gif';
  return 'application/octet-stream';
}

// The ETag changes with the picture, so a browser that has this one gets a short 304 instead.
function sendImage(req: Request, res: Response, image: Buffer, etag: string): void {
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  res.setHeader('Content-Type', detectMimeType(image));
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  res.setHeader('Content-Length', image.length.toString());
  res.status(200).send(image);
}

/** GET /thumbnail/:repoName: the project's thumbnail.png from its repo. */
export async function handleGetThumbnail(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.params, 'repoName');
  if (!repoName) {
    res.status(400).json({ message: 'Invalid repoName' });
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
    logError('handleGetThumbnail', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
}
