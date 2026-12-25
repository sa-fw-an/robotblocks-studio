import type { Request, Response } from 'express';
import { toUsername } from '../lib/account-rules.ts';
import { statusOf } from '../lib/http-error.ts';
import { markSender } from '../lib/mark-sender.ts';
import { textField } from '../lib/request-fields.ts';
import { sendRead } from '../lib/send-read.ts';
import { askToSignIn, signedInAccount, withAccount } from '../middleware/signed-in.ts';
import {
  addToPlaylist,
  changePlaylistWords,
  deletePlaylist,
  makePlaylist,
  moveInPlaylist,
  removeFromPlaylist,
  removeNotShown,
} from '../services/change-playlists.ts';
import type { OwnPlaylist } from '../services/change-playlists.ts';
import { readPlaylistWords } from '../services/playlist-words.ts';
import { listMakerPlaylists, listOwnPlaylists, readPlaylist } from '../services/read-playlists.ts';
import { reportPlaylist } from '../services/reported-playlists.ts';

// A refusal carries its status and a word the app knows. Anything else is the server's own fault.
function answerRefusal(res: Response, error: unknown): void {
  const status = statusOf(error);
  if (status === undefined || !(error instanceof Error)) throw error;
  res.status(status).json({ error: error.message });
}

/** GET /playlists/mine?repoName=: every playlist of the account, each saying whether that project is in it. */
export const handleGetOwnPlaylists = withAccount((req, res, { accountId }) => {
  sendRead(res, { data: listOwnPlaylists(accountId, textField(req.query, 'repoName') ?? '') });
});

/** GET /playlists/by/:username: the playlists one maker shows others. */
export function handleGetMakerPlaylists(req: Request, res: Response): void {
  const username = toUsername(textField(req.params, 'username') ?? '');
  sendRead(res, { data: listMakerPlaylists(username) });
}

/** GET /playlists/one/:id: a playlist with its projects, for anyone who knows its id. */
export function handleGetPlaylist(req: Request, res: Response): void {
  const account = signedInAccount(req);
  const playlist = readPlaylist(textField(req.params, 'id') ?? '', account?.accountId);
  if (playlist !== undefined) sendRead(res, playlist);
  // It may be the caller's own, hidden from others, and their session may be over.
  else if (account === undefined && req.headers.authorization !== undefined) askToSignIn(res);
  else res.status(404).json({ error: 'no-playlist' });
}

/** POST /playlists/make: a new playlist. Answers it, still empty. */
export const handleMakePlaylist = withAccount((req, res, { accountId }) => {
  try {
    const id = makePlaylist(accountId, readPlaylistWords(req.body));
    res.json(readPlaylist(id, accountId));
  } catch (error) {
    answerRefusal(res, error);
  }
});

// Each change answers the playlist as it is now, so a tab that fell behind catches up.
function changeHandler(change: (playlist: OwnPlaylist, body: unknown) => void) {
  return withAccount((req, res, { accountId }) => {
    const id = textField(req.body, 'playlistId') ?? '';
    try {
      change({ id, accountId }, req.body);
      sendRead(res, readPlaylist(id, accountId) ?? { success: true });
    } catch (error) {
      answerRefusal(res, error);
    }
  });
}

const repoNameIn = (body: unknown) => textField(body, 'repoName') ?? '';

/** POST /playlists/change: gives a playlist a new name and description. */
export const handleChangePlaylist = changeHandler((playlist, body) => {
  changePlaylistWords(playlist, readPlaylistWords(body));
});

/** POST /playlists/add: adds a shared project at the end. */
export const handleAddToPlaylist = changeHandler((playlist, body) => {
  addToPlaylist(playlist, repoNameIn(body));
});

/** POST /playlists/remove: takes a project out. */
export const handleRemoveFromPlaylist = changeHandler((playlist, body) => {
  removeFromPlaylist(playlist, repoNameIn(body));
});

/** POST /playlists/removeNotShown: takes out every project that is not shared now. */
export const handleRemoveNotShown = changeHandler(removeNotShown);

/** POST /playlists/move: puts a project before another one in it, or at the end. */
export const handleMoveInPlaylist = changeHandler((playlist, body) => {
  moveInPlaylist(playlist, repoNameIn(body), textField(body, 'before'));
});

/** POST /playlists/delete: deletes a playlist for good. */
export const handleDeletePlaylist = changeHandler(deletePlaylist);

/** POST /playlists/report: reports a playlist, with an optional `description` of why. */
export function handleReportPlaylist(req: Request, res: Response): void {
  const id = textField(req.body, 'playlistId') ?? '';
  const reason = textField(req.body, 'description') ?? '';
  try {
    reportPlaylist(id, reason, markSender(req.ip ?? '', id));
    res.json({ success: true });
  } catch (error) {
    answerRefusal(res, error);
  }
}
