import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import express from 'express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Config } from '../../config.ts';
import { isOwnName } from '../../public-check.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import { statusOf } from '../lib/http-error.ts';
import { logError } from '../lib/log-error.ts';
import { textField } from '../lib/request-fields.ts';
import { hideProject, unhideProject } from '../services/hide-project.ts';
import { deleteProject } from '../services/moderate.ts';
import {
  deleteReportedPlaylist,
  dismissPlaylistReports,
  listReportedPlaylists,
  setPlaylistHidden,
} from '../services/reported-playlists.ts';
import { dismissGone, dismissReports, listReported } from '../services/reported-projects.ts';
import { reportsPage } from './page.ts';

const CSS = readFileSync(new URL('page.css', import.meta.url), 'utf8');
const MOST_CONNECTIONS = 50;

const HEADERS = {
  'content-security-policy':
    "default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'same-origin',
  'cache-control': 'no-store',
};

/** True for a call from this page itself. Any website open in the same browser can call this address too, but it can't
 * hide its own name: it shows in `host` when that name leads here, and in `origin` when it sends a form. */
function isFromThisPage({ method, headers }: Request): boolean {
  const pageAddress = `http://${headers.host ?? ''}`;
  if (!URL.canParse(pageAddress) || !isOwnName(new URL(pageAddress).hostname)) return false;
  return method === 'GET' || headers.origin === pageAddress;
}

const refuseOtherPages: RequestHandler = (request, response, next) => {
  response.set(HEADERS);
  if (isFromThisPage(request)) next();
  else response.status(403).send('Open this page on the computer that runs the server.');
};

type Act = (name: string, upTo: number) => Promise<void> | void;

async function deleteReported(repoName: string): Promise<void> {
  await deleteProject(repoName);
  dismissReports(repoName, Infinity);
}

/** What each button does, by the address its form is sent to. */
const ACTIONS: Readonly<Record<string, Act>> = {
  hide: hideProject,
  unhide: unhideProject,
  dismiss: dismissReports,
  'dismiss-gone': dismissGone,
  delete: deleteReported,
};

/** The same for a playlist's buttons. */
const PLAYLIST_ACTIONS: Readonly<Record<string, Act>> = {
  'hide-playlist': (id) => {
    setPlaylistHidden(id, true);
  },
  'unhide-playlist': (id) => {
    setPlaylistHidden(id, false);
  },
  'dismiss-playlist': dismissPlaylistReports,
  'delete-playlist': (id) => {
    deleteReportedPlaylist(id);
  },
};

// `field` holds what the form is about: a project's name or a playlist's id.
function runAction(act: Act, field: 'repoName' | 'playlistId') {
  return async (request: Request, response: Response): Promise<void> => {
    const upTo = Number(textField(request.body, 'upTo') ?? 0);
    await act(textField(request.body, field) ?? '', upTo);
    // The page is asked for again, so reloading it never sends the form twice.
    response.redirect(303, '/');
  };
}

async function sendPicture(request: Request, response: Response): Promise<void> {
  const file = await getGitHost().getFile(
    textField(request.query, 'repoName') ?? '',
    'thumbnail.png',
  );
  response.type('png').send(Buffer.from(file.base64, 'base64'));
}

function answerAfterError(
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (statusOf(error) === 404) {
    // The project was deleted meanwhile, in another tab or by its maker: a fresh page shows that.
    if (request.method === 'POST') response.redirect(303, '/');
    else response.status(404).end();
    return;
  }
  logError('reports page', error);
  response
    .status(500)
    .type('text')
    .send('That did not work. The server wrote down why. Go back and try again.');
}

/** The server of the reports page, apart from the public one: nothing on the public port can ever reach it. */
export function makeReportsServer({ allowedOrigins }: Pick<Config, 'allowedOrigins'>): Server {
  const app = express();
  app.disable('x-powered-by');
  app.use(refuseOtherPages);
  app.get('/', (_request, response) => {
    const page = reportsPage(listReported(), listReportedPlaylists(), allowedOrigins[0] ?? '');
    response.type('html').send(page);
  });
  app.get('/page.css', (_request, response) => {
    response.type('css').send(CSS);
  });
  app.get('/picture', sendPicture);
  const readForm = express.urlencoded({ extended: false, limit: '10kb' });
  for (const [name, act] of Object.entries(ACTIONS)) {
    app.post(`/${name}`, readForm, runAction(act, 'repoName'));
  }
  for (const [name, act] of Object.entries(PLAYLIST_ACTIONS)) {
    app.post(`/${name}`, readForm, runAction(act, 'playlistId'));
  }
  app.use(answerAfterError);
  const server = createServer(app);
  server.maxConnections = MOST_CONNECTIONS;
  return server;
}
