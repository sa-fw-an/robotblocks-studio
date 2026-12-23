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

const HOW_TO = `Use one of:
  node moderate-planet.ts reports          the reports people sent
  node moderate-planet.ts clear-reports    forget every report
  node moderate-planet.ts projects         the 100 newest projects, hidden ones too
  node moderate-planet.ts delete my-song   delete a project for good
  node moderate-planet.ts accounts         the 100 newest accounts, and how many projects each has
  node moderate-planet.ts delete-account ana   delete an account for good, with all its projects
`;

function printList(list: readonly unknown[]): void {
  for (const item of list) process.stdout.write(`${toPlainText(item)}\n`);
  process.stdout.write(`${String(list.length)} in all\n`);
}

// GitHub has pages of its own for the repos and reports kept there.
function refuseOnGitHub(): void {
  if (gitHostMode() === 'real') throw new Error('Planet uses GitHub: moderate the repos there');
}

async function deleteAccountNamed(username: string): Promise<void> {
  const accountId = findAccountId(username);
  if (accountId === undefined) throw new Error('No such account');
  await deleteAccount(accountId);
}

async function runCommand([command, name]: string[]): Promise<void> {
  if (command === 'accounts') printList(listAccounts());
  else if (command === 'delete-account' && name !== undefined) await deleteAccountNamed(name);
  else {
    refuseOnGitHub();
    await runProjectCommand(command, name);
  }
}

async function runProjectCommand(command?: string, repoName?: string): Promise<void> {
  if (command === 'reports') printList(listReports());
  else if (command === 'clear-reports') clearReports();
  else if (command === 'projects') printList(listNewest());
  else if (command === 'delete' && repoName !== undefined) await deleteProject(repoName);
  else process.stdout.write(HOW_TO);
}

try {
  await runCommand(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${String(error)}\n`);
  process.exitCode = 1;
}
