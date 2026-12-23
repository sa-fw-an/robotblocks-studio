import { gitHostMode } from './git-planet/lib/choose-git-host.ts';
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
`;

// Written as JSON, so a stranger's words can't hold codes that change what the terminal shows.
function printList(list: readonly unknown[]): void {
  for (const item of list) process.stdout.write(`${JSON.stringify(item)}\n`);
  process.stdout.write(`${String(list.length)} in all\n`);
}

function runCommand([command, repoName]: string[]): void {
  if (command === 'reports') printList(listReports());
  else if (command === 'clear-reports') clearReports();
  else if (command === 'projects') printList(listNewest());
  else if (command === 'delete' && repoName !== undefined) deleteProject(repoName);
  else process.stdout.write(HOW_TO);
}

try {
  if (gitHostMode() === 'real') throw new Error('Planet uses GitHub: moderate the repos there');
  runCommand(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${String(error)}\n`);
  process.exitCode = 1;
}
