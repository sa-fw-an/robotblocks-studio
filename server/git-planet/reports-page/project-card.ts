import type { Report, ReportedProject } from '../services/reported-projects.ts';
import { escapeHtml } from './html.ts';

const MOST_REASONS = 20;

const DAY = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

/** "1 report", or "5 reports". */
export function countWords(count: number, one: string, many = `${one}s`): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}

function dayOf(sentAt: string): string {
  const date = new Date(sentAt);
  return Number.isNaN(date.getTime()) ? '' : DAY.format(date);
}

// `bdi` and `dir` keep words that turn the line around, like Arabic, from moving what stands beside them.
function reasonLine({ reason, sentAt }: Report): string {
  return `<li><span dir="auto">${escapeHtml(reason)}</span> <time>${dayOf(sentAt)}</time></li>`;
}

function reasonList(reports: Report[]): string {
  if (reports.length === 0) return '';
  const lines = reports.slice(0, MOST_REASONS).map(reasonLine).join('');
  const left = reports.length - MOST_REASONS;
  const more = left > 0 ? `<p class="quiet">And ${countWords(left, 'older report')}.</p>` : '';
  return `<ul class="reasons">${lines}</ul>${more}`;
}

type Button = { action: string; words: string; look?: string };

function button(project: ReportedProject, { action, words, look = '' }: Button): string {
  // Reports that come in after this page was made stay, as nobody has read them.
  const newest = Math.max(0, ...project.reports.map((report) => report.number));
  return `<form method="post" action="/${action}">
    <input type="hidden" name="repoName" value="${escapeHtml(project.repoName)}">
    <input type="hidden" name="upTo" value="${String(newest)}">
    <button class="${look}">${words}</button>
  </form>`;
}

function deleteButton(project: ReportedProject): string {
  return `<details>
    <summary>Delete for good…</summary>
    <p>This deletes the project with every saved version. It can't be undone.</p>
    ${button(project, { action: 'delete', words: 'Yes, delete it', look: 'danger' })}
  </details>`;
}

function buttons(project: ReportedProject, appAddress: string): string {
  const link = `${appAddress}/?id=${encodeURIComponent(project.repoName)}`;
  const open = `<a class="button" href="${escapeHtml(link)}" target="_blank" rel="noreferrer">Open</a>`;
  if (project.isHiddenHere) {
    return button(project, { action: 'unhide', words: 'Show again' }) + deleteButton(project);
  }
  return [
    // Only its maker can open a project that is not shared.
    project.isShown ? open : '',
    button(project, { action: 'hide', words: 'Hide', look: 'main' }),
    button(project, { action: 'dismiss', words: 'Dismiss reports' }),
    deleteButton(project),
  ].join('');
}

function picture(project: ReportedProject): string {
  if (!project.hasPicture) return '<div class="picture">No picture</div>';
  const address = `/picture?repoName=${encodeURIComponent(project.repoName)}`;
  return `<img class="picture" src="${escapeHtml(address)}" alt="" loading="lazy">`;
}

/** One project: its picture, words and reports, and what can be done with it. */
export function projectCard(project: ReportedProject, appAddress: string): string {
  const count = project.reports.length;
  const isTakenOff = !project.isShown && !project.isHiddenHere;
  return `<li class="card">
    ${picture(project)}
    <div class="words">
      <h3 dir="auto">${escapeHtml(project.title || project.repoName)}</h3>
      <p class="quiet">by <bdi>${escapeHtml(project.maker)}</bdi> · ${countWords(count, 'report')}</p>
      ${isTakenOff ? '<p class="quiet">Its maker is not sharing it now.</p>' : ''}
      <p class="description" dir="auto">${escapeHtml(project.description)}</p>
      ${reasonList(project.reports)}
      <div class="actions">${buttons(project, appAddress)}</div>
    </div>
  </li>`;
}
