import { startApp } from './app/start-app';
import { showStartFailure } from './app/start-failure';

const rootElement = document.getElementById('root');
if (rootElement === null) throw new Error('index.html has no #root element');

startApp(rootElement).catch((error: unknown) => {
  showStartFailure(rootElement);
  window.reportError(error);
});
