import type { ReportList, ReportedProject } from '../services/reported-projects.ts';
import { countWords, projectCard } from './project-card.ts';

function section(title: string, projects: ReportedProject[], appAddress: string): string {
  if (projects.length === 0) return '';
  const cards = projects.map((project) => projectCard(project, appAddress)).join('');
  return `<section><h2>${title}</h2><ul class="cards">${cards}</ul></section>`;
}

function goneSection(gone: ReportList['gone']): string {
  if (gone.length === 0) return '';
  const count = gone.reduce((sum, { reports }) => sum + reports.length, 0);
  return `<section>
    <h2>Deleted projects</h2>
    <p>${countWords(count, 'report is', 'reports are')} about projects that are not on Planet any more.</p>
    <form method="post" action="/dismiss-gone"><button>Clear them</button></form>
  </section>`;
}

/** The whole page. It has no scripts: each button is a form. */
export function reportsPage(list: ReportList, appAddress: string): string {
  const waiting = list.waiting.length;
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
    ${section('Waiting for you', list.waiting, appAddress)}
    ${section('Hidden by you', list.hidden, appAddress)}
    ${goneSection(list.gone)}
  </main>
</body>
</html>`;
}
