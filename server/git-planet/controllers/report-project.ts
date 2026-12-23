import { createHmac, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { moderationRepo } from '../services/moderate.ts';

function reportBody(repoName: string, description: string | undefined): string {
  const githubLink = getGitHost().repoUrl(repoName);
  return [
    `A user has reported the project **${repoName}**.`,
    '',
    '## Project Links',
    `- **GitHub repo:** [${repoName}](${githubLink})`,
    '',
    '## Reason provided',
    description || 'No reason provided.',
  ].join('\n');
}

// The key is new each time the server starts, so nobody can work an address out from a kept mark.
const markKey = randomBytes(32);

function markSender(address: string, repoName: string): string {
  return createHmac('sha256', markKey)
    .update(`${callerGroup(address)} ${repoName}`)
    .digest('base64url');
}

// Every report is an issue in one moderation repo, so whoever moderates sees them all in one place.
/** POST /report: reports a project, with an optional `description` of why. */
export async function handleReportProject(req: Request, res: Response): Promise<void> {
  const repoName = textField(req.body, 'repoName');
  if (!repoName) {
    res.status(400).json({ message: 'Invalid repoName' });
    return;
  }
  try {
    await getGitHost().createIssue(moderationRepo(), {
      title: `Report: Project ${repoName}`,
      body: reportBody(repoName, textField(req.body, 'description')),
      labels: ['report', 'moderation'],
      about: repoName,
      sentBy: markSender(req.ip ?? '', repoName),
    });
    res.status(200).json({ message: 'Project reported successfully' });
  } catch (error) {
    answerFailure(res, 'handleReportProject', error, 'Internal Server Error');
  }
}
