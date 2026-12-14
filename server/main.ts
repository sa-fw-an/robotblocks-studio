import { readConfig } from './config.ts';
import { FEATURES } from './features.ts';
import { makeServer } from './start-server.ts';

const config = readConfig(process.env);
makeServer(config, FEATURES).listen(config.port, config.host, () => {
  process.stdout.write(`The server is listening at http://${config.host}:${config.port}\n`);
});
