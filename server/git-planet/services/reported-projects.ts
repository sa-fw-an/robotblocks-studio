import { fieldOf } from '../../json.ts';
import { getDb, numberOf, textOf } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import { clearIssuesAbout } from '../lib/local-github-records.ts';
import { listReports, moderationRepo } from './moderate.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

/** One report: why, and when it was sent. */
export type Report = { number: number; reason: string; sentAt: string };

/** A project with its reports, newest first. `isHiddenHere` when whoever runs the server hid it. */
export type ReportedProject = {
  repoName: string;
  title: string;
  description: string;
  maker: string;
  hasPicture: boolean;
  isShown: boolean;
  isHiddenHere: boolean;
  reports: Report[];
};

/** What the reports page lists. `gone` are reports about projects that are not on Planet any more. */
export type ReportList = {
  waiting: ReportedProject[];
  hidden: ReportedProject[];
  gone: { repoName: string; reports: Report[] }[];
};

// What report-project.ts writes above the words a person typed.
const REASON_HEADING = '## Reason provided\n';

function textIn(issue: unknown, name: string): string {
  const value = fieldOf(issue, name);
  return typeof value === 'string' ? value : '';
}

function readReport(issue: unknown): Report {
  const body = textIn(issue, 'body');
  const start = body.indexOf(REASON_HEADING);
  return {
    number: Number(fieldOf(issue, 'number')),
    reason: start === -1 ? body : body.slice(start + REASON_HEADING.length),
    sentAt: textIn(issue, 'created_at'),
  };
}

function reportsByProject(): Map<string, Report[]> {
  const byProject = new Map<string, Report[]>();
  for (const issue of listReports()) {
    const about = textIn(issue, 'about');
    byProject.set(about, [readReport(issue), ...(byProject.get(about) ?? [])]);
  }
  return byProject;
}

function readProject(row: Row, reports: Report[]): ReportedProject {
  return {
    repoName: textOf(row, 'repoName'),
    title: textOf(row, 'projectName'),
    description: textOf(row, 'description'),
    // A project from before accounts has no maker, only the name typed with it.
    maker: typeof row.maker === 'string' ? row.maker : textOf(row, 'creatorName'),
    hasPicture: numberOf(row, 'hasThumbnail') === 1,
    isShown: numberOf(row, 'visible') === 1,
    isHiddenHere: numberOf(row, 'isHiddenHere') === 1,
    reports,
  };
}

/** Every reported project, the most reported first, and every hidden one. */
export function listReported(): ReportList {
  const byProject = reportsByProject();
  const findProject = getDb().prepare(
    `SELECT ${PUBLIC_PROJECT_COLUMNS}, hidden_projects.repoName IS NOT NULL AS isHiddenHere
     FROM projects LEFT JOIN hidden_projects USING (repoName) WHERE projects.repoName = ?`,
  );
  const hiddenNames = getDb().prepare('SELECT repoName FROM hidden_projects').all();
  const names = new Set([
    ...byProject.keys(),
    ...hiddenNames.map((row) => textOf(row, 'repoName')),
  ]);
  const list: ReportList = { waiting: [], hidden: [], gone: [] };
  for (const repoName of names) {
    const reports = byProject.get(repoName) ?? [];
    const row = findProject.get(repoName);
    if (row === undefined) {
      list.gone.push({ repoName, reports });
      continue;
    }
    const project = readProject(row, reports);
    if (project.isHiddenHere) list.hidden.push(project);
    else list.waiting.push(project);
  }
  list.waiting.sort((first, second) => second.reports.length - first.reports.length);
  return list;
}

/** Forgets the reports about one project, up to the number of the newest one that was read. */
export function dismissReports(repoName: string, upTo: number): void {
  clearIssuesAbout(moderationRepo(), repoName, upTo);
}

/** Forgets every report about a project that is not on Planet any more. */
export function dismissGone(): void {
  for (const { repoName } of listReported().gone) dismissReports(repoName, Infinity);
}
