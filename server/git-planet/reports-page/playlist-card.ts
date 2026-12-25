import type { ReportedPlaylist } from '../services/reported-playlists.ts';
import { escapeHtml } from './html.ts';
import { countWords, reasonList } from './report-parts.ts';

type Button = { action: string; words: string; look?: string };

function button(playlist: ReportedPlaylist, { action, words, look = '' }: Button): string {
  // Reports that come in after this page was made stay, as nobody has read them.
  const newest = Math.max(0, ...playlist.reports.map((report) => report.number));
  return `<form method="post" action="/${action}-playlist">
    <input type="hidden" name="playlistId" value="${escapeHtml(playlist.id)}">
    <input type="hidden" name="upTo" value="${String(newest)}">
    <button class="${look}">${words}</button>
  </form>`;
}

function buttons(playlist: ReportedPlaylist, appAddress: string): string {
  const link = `${appAddress}/?playlist=${encodeURIComponent(playlist.id)}`;
  const deleteButton = `<details>
    <summary>Delete for good…</summary>
    <p>This deletes the playlist. The projects in it stay on Planet. It can't be undone.</p>
    ${button(playlist, { action: 'delete', words: 'Yes, delete it', look: 'danger' })}
  </details>`;
  if (playlist.isHiddenHere) {
    return button(playlist, { action: 'unhide', words: 'Show again' }) + deleteButton;
  }
  return [
    `<a class="button" href="${escapeHtml(link)}" target="_blank" rel="noreferrer">Open</a>`,
    button(playlist, { action: 'hide', words: 'Hide', look: 'main' }),
    button(playlist, { action: 'dismiss', words: 'Dismiss reports' }),
    deleteButton,
  ].join('');
}

/** One playlist: its words and reports, and what can be done with it. */
export function playlistCard(playlist: ReportedPlaylist, appAddress: string): string {
  const { name, maker, projectCount, isHiddenHere, description, reports } = playlist;
  return `<li class="card">
    <div class="picture">Playlist, projects: ${String(projectCount)}</div>
    <div class="words">
      <h3 dir="auto">${escapeHtml(name)}</h3>
      <p class="quiet">by <bdi>${escapeHtml(maker)}</bdi> · ${countWords(reports)}</p>
      ${isHiddenHere ? '<p class="quiet">Its maker can still change it, so look at it once it shows again.</p>' : ''}
      <p class="description" dir="auto">${escapeHtml(description)}</p>
      ${reasonList(reports)}
      <div class="actions">${buttons(playlist, appAddress)}</div>
    </div>
  </li>`;
}
