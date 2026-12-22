import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';

// The browser writes these errors' messages, about the code. Any other message may quote the project or a file name.
const CODE_ERRORS = ['TypeError', 'ReferenceError', 'RangeError'];
// One step of a trace ends with its line and column, like `index-3fa.js:1:2045`.
const TRACE_STEP = /:\d+:\d+\)?$/;
// Everything up to an address's last slash: it may name the user's own folders or server.
const ADDRESS_START = /[a-z-]+:\/\/[^\s)]*\//gi;

function withoutAddresses(text: string): string {
  return text.replaceAll(ADDRESS_START, '');
}

// Chrome puts the message above the steps, so only lines that are steps are kept.
function traceSteps(error: Error): string[] {
  const lines = (error.stack ?? '').replace(error.message, '').split('\n');
  return lines.map((line) => withoutAddresses(line.trim())).filter((line) => TRACE_STEP.test(line));
}

/** What a bug report needs: the app version, the browser, and where in the code it failed. Nothing personal. */
export function errorDetails(error: unknown, appVersion: string): string {
  const lines = [`RobotBlocks Studio ${appVersion}`, navigator.userAgent];
  if (!(error instanceof Error)) return [...lines, typeof error].join('\n');
  const isAboutCode = CODE_ERRORS.includes(error.name);
  const message = isAboutCode ? `: ${withoutAddresses(error.message)}` : '';
  return [...lines, `${error.name}${message}`, ...traceSteps(error)].join('\n');
}

type CopyParts = {
  appVersion: string;
  findText: FindText;
  notifications: Pick<NotificationStore, 'notify'>;
};

/** Copies the error's details for a bug report, and says whether that worked. */
export async function copyErrorDetails(parts: CopyParts, error: unknown): Promise<void> {
  const { findText, notifications } = parts;
  try {
    await navigator.clipboard.writeText(errorDetails(error, parts.appVersion));
    notifications.notify({ kind: 'success', words: findText('window.errorDetails.copied') });
  } catch {
    // The browser may block the clipboard, or have none over plain http.
    notifications.notify({ kind: 'warning', words: findText('window.errorDetails.notCopied') });
  }
}
