import type { Request, Response } from 'express';
import { logError } from '../lib/log-error.ts';
import { sendRead } from '../lib/send-read.ts';
import { getTagCounts } from '../services/count-tags.ts';

// The most used tags are the ones shown as buttons.
const DISPLAYED_TAGS = 8;
// The app offers this many to someone who tags a project, and never shows more.
const SENT_TAGS = 10;

type TagEntry = {
  TagName: string;
  IsTagUserAddable: '1';
  IsDisplayTag: '0' | '1';
  usageCount: number;
};

const toTagName = (topic: string): string => topic.charAt(0).toUpperCase() + topic.slice(1);

function makeManifest(): Record<string, TagEntry> {
  const manifest: Record<string, TagEntry> = {};
  [...getTagCounts()].slice(0, SENT_TAGS).forEach(([topic, count], index) => {
    manifest[topic] = {
      TagName: toTagName(topic),
      IsTagUserAddable: '1',
      IsDisplayTag: index < DISPLAYED_TAGS ? '1' : '0',
      usageCount: count,
    };
  });
  return manifest;
}

/** GET /tagManifest: the most used tags of the published projects, most used first, with how often each is used. */
export function handleGetTagManifest(_req: Request, res: Response): void {
  try {
    sendRead(res, { success: true, data: makeManifest() });
  } catch (error) {
    logError('handleGetTagManifest', error);
    res.status(500).json({ error: 'Failed to fetch tag manifest' });
  }
}
