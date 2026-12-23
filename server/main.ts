import { readConfig } from './config.ts';
import { FEATURES } from './features.ts';
import { makeServer } from './start-server.ts';

function start(): void {
  const config = readConfig(process.env);
  makeServer(config, FEATURES).listen(config.port, config.host, () => {
    process.stdout.write(`The server is listening at http://${config.host}:${config.port}\n`);
  });
}

try {
  start();
} catch (error) {
  // A wrong setting: one line says which, and the server stays off.
  process.stderr.write(`The server did not start. ${String(error)}\n`);
  process.exitCode = 1;
}
