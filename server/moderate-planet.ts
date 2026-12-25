import { gitHostMode } from './git-planet/lib/choose-git-host.ts';
import { toPlainText } from './git-planet/lib/plain-text.ts';
import {
  deleteAccount,
  findAccountId,
  listAccounts,
} from './git-planet/services/delete-account.ts';
import {
  clearReports,
  deleteProject,
  listNewest,
  listReports,
} from './git-planet/services/moderate.ts';
import {
  deleteReportedPlaylist,
  listReportedPlaylists,
} from './git-planet/services/reported-playlists.ts';

const HOW_TO = `Use one of:
  node moderate-planet.ts reports          the reports people sent
  node moderate-planet.ts clear-reports    forget every report
  node moderate-planet.ts projects         the 100 newest projects, hidden ones too
  node moderate-planet.ts delete my-song   delete a project for good
  node moderate-planet.ts accounts         the 100 newest accounts, and how many projects each has
  node moderate-planet.ts delete-account ana   delete an account for good, with all its projects
  node moderate-planet.ts playlist-reports the reported and hidden playlists, each with its id
  node moderate-planet.ts delete-playlist id   delete a playlist for good; its projects stay
`;

function printList(list: readonly unknown[]): void {
  for (const item of list) process.stdout.write(`${toPlainText(item)}\n`);
  process.stdout.write(`${String(list.length)} in all\n`);
}

// On GitHub each report is an issue, on a page of its own.
function refuseOnGitHub(): void {
  if (gitHostMode() === 'real') throw new Error('Planet uses GitHub: the reports are issues there');
}

function runReportsCommand(command: 'reports' | 'clear-reports'): void {
  refuseOnGitHub();
  if (command === 'reports') printList(listReports());
  else clearReports();
}

async function deleteAccountNamed(username: string): Promise<void> {
  const accountId = findAccountId(username);
  if (accountId === undefined) throw new Error('No such account');
  await deleteAccount(accountId);
}

// Gives back false when the command is not about playlists.
function runPlaylistCommand([command, id]: string[]): boolean {
  if (command === 'playlist-reports') printList(listReportedPlaylists());
  else if (command !== 'delete-playlist' || id === undefined) return false;
  else if (!deleteReportedPlaylist(id)) throw new Error('No such playlist');
  return true;
}

async function runCommand([command, name]: string[]): Promise<void> {
  if (command === 'accounts') printList(listAccounts());
  else if (command === 'delete-account' && name !== undefined) await deleteAccountNamed(name);
  else if (command === 'projects') printList(listNewest());
  else if (command === 'delete' && name !== undefined) await deleteProject(name);
  else if (command === 'reports' || command === 'clear-reports') runReportsCommand(command);
  else process.stdout.write(HOW_TO);
}

try {
  const words = process.argv.slice(2);
  if (!runPlaylistCommand(words)) await runCommand(words);
} catch (error) {
  process.stderr.write(`${String(error)}\n`);
  process.exitCode = 1;
}
