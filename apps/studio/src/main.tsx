import { startApp } from './app/start-app';

const rootElement = document.getElementById('root');
if (rootElement === null) throw new Error('index.html has no #root element');

void startApp(rootElement);
