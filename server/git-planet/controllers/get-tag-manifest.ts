import type { Request, Response } from 'express';
import { getDb, textOf } from '../lib/db.ts';
import { logError } from '../lib/log-error.ts';
import { sendRead } from '../lib/send-read.ts';

// The most used tags are the ones shown as buttons.
const DISPLAYED_TAGS = 8;
// What a project made without tags has in their place.
const NO_TAGS = 'default';

type TagEntry = {
  TagName: string;
  IsTagUserAddable: '1';
  IsDisplayTag: '0' | '1';
  usageCount: number;
};

const toTagName = (topic: string): string => topic.charAt(0).toUpperCase() + topic.slice(1);

function countTopics(): Map<string, number> {
  const rows = getDb()
    .prepare(
      `SELECT theme FROM projects WHERE visible = 1 AND theme IS NOT NULL AND TRIM(theme) <> ''`,
    )
    .all();
  const topicCounts = new Map<string, number>();
  for (const row of rows) {
    const topics = textOf(row, 'theme')
      .split(',')
      .map((topic) => topic.trim().toLowerCase());
    for (const topic of topics.filter((name) => name !== '' && name !== NO_TAGS)) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
  }
  return topicCounts;
}

/** GET /tagManifest: every tag of the published projects, most used first, with how often each is used. */
export function handleGetTagManifest(_req: Request, res: Response): void {
  try {
    const manifest: Record<string, TagEntry> = {};
    const sorted = [...countTopics()].sort((first, second) => second[1] - first[1]);
    sorted.forEach(([topic, count], index) => {
      manifest[topic] = {
        TagName: toTagName(topic),
        IsTagUserAddable: '1',
        IsDisplayTag: index < DISPLAYED_TAGS ? '1' : '0',
        usageCount: count,
      };
    });
    sendRead(res, { success: true, data: manifest });
  } catch (error) {
    logError('handleGetTagManifest', error);
    res.status(500).json({ error: 'Failed to fetch tag manifest' });
  }
}
