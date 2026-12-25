import { readConfig } from './config.ts';
import type { Config } from './config.ts';
import { FEATURES } from './features.ts';
import { gitHostMode } from './git-planet/lib/choose-git-host.ts';
import { makeReportsServer } from './git-planet/reports-page/reports-server.ts';
import { makeServer } from './start-server.ts';

// On GitHub each report is an issue, on a page of its own.
function startReportsPage(config: Config): void {
  const { reportsPort, reportsHost, environment } = config;
  const hasReportsHere = environment.GIT_PLANET === 'on' && gitHostMode() === 'local';
  if (reportsPort === undefined || !hasReportsHere) return;
  makeReportsServer(config).listen(reportsPort, reportsHost, () => {
    process.stdout.write(`The reports page is on port ${reportsPort}\n`);
  });
}

function start(): void {
  const config = readConfig(process.env);
  makeServer(config, FEATURES).listen(config.port, config.host, () => {
    process.stdout.write(`The server is listening at http://${config.host}:${config.port}\n`);
  });
  startReportsPage(config);
}

try {
  start();
} catch (error) {
  // A wrong setting: one line says which, and the server stays off.
  process.stderr.write(`The server did not start. ${String(error)}\n`);
  process.exitCode = 1;
}
