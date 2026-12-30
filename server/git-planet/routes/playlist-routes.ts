import express from 'express';
import type { Router } from 'express';
import { jsonBody } from '../../read-body.ts';
import {
  handleAddToPlaylist,
  handleChangePlaylist,
  handleDeletePlaylist,
  handleGetMakerPlaylists,
  handleGetOwnPlaylists,
  handleGetPlaylist,
  handleMakePlaylist,
  handleMoveInPlaylist,
  handleRemoveFromPlaylist,
  handleRemoveNotShown,
  handleReportPlaylist,
} from '../controllers/playlists.ts';
import { refuseWhileUnread } from '../lib/send-read.ts';
import { refuseSignedOut } from '../middleware/signed-in.ts';
import { hourlyLimit } from './hourly-limit.ts';

// A name, a description and a project's name, even with each letter written as a code.
const PLAYLIST_BODY = jsonBody({ mostBytes: 10_000 });

/** Planet's playlist routes, mounted at /api/github/playlists. A class shares one address, so the limits fit a class. */
export function makePlaylistRouter(): Router {
  const router = express.Router();
  const read = [hourlyLimit(6000, 'Too many calls. Limit: 6000 per hour.'), refuseWhileUnread];
  const make = hourlyLimit(240, 'Too many new playlists from this IP. Limit: 240 per hour.');
  const change = hourlyLimit(3600, 'Too many changes from this IP. Limit: 3600 per hour.');
  const report = hourlyLimit(60, 'Too many report requests from this IP. Limit: 60 per hour.');
  // Each limit stands before the body is read, so a caller over it costs nothing.
  const own = [refuseSignedOut, PLAYLIST_BODY];
  router.get('/mine', read, handleGetOwnPlaylists);
  router.get('/by/:username', read, handleGetMakerPlaylists);
  router.get('/one/:id', read, handleGetPlaylist);
  router.post('/make', make, own, handleMakePlaylist);
  router.post('/change', change, own, handleChangePlaylist);
  router.post('/add', change, own, handleAddToPlaylist);
  router.post('/remove', change, own, handleRemoveFromPlaylist);
  router.post('/removeNotShown', change, own, handleRemoveNotShown);
  router.post('/move', change, own, handleMoveInPlaylist);
  router.post('/delete', change, own, handleDeletePlaylist);
  router.post('/report', report, PLAYLIST_BODY, handleReportPlaylist);
  return router;
}
