import type { ReportedPlaylist } from '../services/reported-playlists.ts';
import type { ReportList } from '../services/reported-projects.ts';
import { playlistCard } from './playlist-card.ts';
import { projectCard } from './project-card.ts';

function section(title: string, cards: string[]): string {
  if (cards.length === 0) return '';
  return `<section><h2>${title}</h2><ul class="cards">${cards.join('')}</ul></section>`;
}

function goneSection(gone: ReportList['gone']): string {
  if (gone.length === 0) return '';
  const count = gone.reduce((sum, { reports }) => sum + reports.length, 0);
  return `<section>
    <h2>Deleted projects</h2>
    <p>Reports about projects that are not on Planet any more: ${String(count)}.</p>
    <form method="post" action="/dismiss-gone"><button>Clear them</button></form>
  </section>`;
}

/** The whole page. It has no scripts: each button is a form. */
export function reportsPage(
  list: ReportList,
  playlists: ReportedPlaylist[],
  appAddress: string,
): string {
  const waitingPlaylists = playlists.filter((playlist) => !playlist.isHiddenHere);
  const hiddenPlaylists = playlists.filter((playlist) => playlist.isHiddenHere);
  const projectCards = (projects: ReportList['waiting']) =>
    projects.map((project) => projectCard(project, appAddress));
  const playlistCards = (shown: ReportedPlaylist[]) =>
    shown.map((playlist) => playlistCard(playlist, appAddress));
  const waiting = list.waiting.length + waitingPlaylists.length;
  const empty =
    waiting === 0
      ? '<p class="empty">No reports are waiting. Reload the page to check again.</p>'
      : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${waiting === 0 ? '' : `(${String(waiting)}) `}Planet reports</title>
  <link rel="stylesheet" href="/page.css">
</head>
<body>
  <main>
    <h1>Planet reports</h1>
    <p class="quiet">Only this computer can open this page.</p>
    ${empty}
    ${section('Waiting for you', projectCards(list.waiting))}
    ${section('Playlists waiting for you', playlistCards(waitingPlaylists))}
    ${section('Hidden by you', projectCards(list.hidden))}
    ${section('Playlists hidden by you', playlistCards(hiddenPlaylists))}
    ${goneSection(list.gone)}
  </main>
</body>
</html>`;
}
