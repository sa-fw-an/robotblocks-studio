import type { ReportedProject } from '../services/reported-projects.ts';
import { escapeHtml } from './html.ts';
import { countWords, reasonList } from './report-parts.ts';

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
  const isTakenOff = !project.isShown && !project.isHiddenHere;
  return `<li class="card">
    ${picture(project)}
    <div class="words">
      <h3 dir="auto">${escapeHtml(project.title || project.repoName)}</h3>
      <p class="quiet">by <bdi>${escapeHtml(project.maker)}</bdi> · ${countWords(project.reports)}</p>
      ${project.isHiddenHere ? '<p class="quiet">Its maker can still change it, so look at it once it shows again.</p>' : ''}
      ${isTakenOff ? '<p class="quiet">Its maker is not sharing it now.</p>' : ''}
      <p class="description" dir="auto">${escapeHtml(project.description)}</p>
      ${reasonList(project.reports)}
      <div class="actions">${buttons(project, appAddress)}</div>
    </div>
  </li>`;
}
