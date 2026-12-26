import type { Report } from '../services/reported-projects.ts';
import { escapeHtml } from './html.ts';

const MOST_REASONS = 20;

const DAY = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

// `bdi` and `dir` keep words that turn the line around, like Arabic, from moving what stands beside them.
function reasonLine({ reason, sentAt }: Report): string {
  return `<li><span dir="auto">${escapeHtml(reason)}</span> <time>${DAY.format(new Date(sentAt))}</time></li>`;
}

/** The reasons people gave, the newest first. */
export function reasonList(reports: Report[]): string {
  if (reports.length === 0) return '';
  const lines = reports.slice(0, MOST_REASONS).map(reasonLine).join('');
  const left = reports.length - MOST_REASONS;
  const more = left > 0 ? `<p class="quiet">And ${String(left)} more.</p>` : '';
  return `<ul class="reasons">${lines}</ul>${more}`;
}

/** How many reports there are, in words. */
export function countWords(reports: Report[]): string {
  return reports.length === 1 ? '1 report' : `${String(reports.length)} reports`;
}
