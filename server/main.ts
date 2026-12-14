import { readConfig } from './config.ts';
import { FEATURES } from './features.ts';
import { makeServer } from './start-server.ts';

const config = readConfig(process.env);
makeServer(config, FEATURES).listen(config.port, () => {
  process.stdout.write(`The server is listening at http://localhost:${config.port}\n`);
});
