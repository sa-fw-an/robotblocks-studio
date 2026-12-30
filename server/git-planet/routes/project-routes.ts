import express from 'express';
import type { Router } from 'express';
import { handleChangeDetails } from '../controllers/change-details.ts';
import { handleCloseOffer } from '../controllers/close-offer.ts';
import { handleCreateProject } from '../controllers/create-project.ts';
import { handleDeleteProject } from '../controllers/delete-project.ts';
import { handleDownloadProject } from '../controllers/download-project.ts';
import { handleEditProject } from '../controllers/edit-project.ts';
import { handleForkProject } from '../controllers/fork-project.ts';
import { handleForkWithHistory } from '../controllers/fork-with-history.ts';
import { handleGetCommits } from '../controllers/get-commits.ts';
import { handleGetProjectData } from '../controllers/get-project-data.ts';
import { handleGetProjectDataWithCommit } from '../controllers/get-project-data-with-commit.ts';
import { handleGetProjects } from '../controllers/get-projects.ts';
import { handleGetOpenPullRequests } from '../controllers/get-pull-request.ts';
import { handleGetTagManifest } from '../controllers/get-tag-manifest.ts';
import { handleGetThumbnail } from '../controllers/get-thumbnail.ts';
import { handleLikeProject } from '../controllers/like-project.ts';
import { handleClaim, handleGetMaker, handleGetMine } from '../controllers/own-projects.ts';
import { handlePublishProject } from '../controllers/publish-project.ts';
import { handleCreatePR } from '../controllers/pull-request.ts';
import { handleReportProject } from '../controllers/report-project.ts';
import { handleSearchProjects } from '../controllers/search-projects.ts';
import { handleToggleVisibility } from '../controllers/toggle-visibility.ts';
import { jsonBody } from '../../read-body.ts';
import { limitOpenCalls } from '../../open-calls.ts';
import type { BodySize } from '../../read-body.ts';
import { announceGitHostMode } from '../lib/choose-git-host.ts';
import { readStorageLimit } from '../lib/storage.ts';
import { refuseWhileUnread } from '../lib/send-read.ts';
import {
  weighDownload,
  weighNewest,
  weighOffers,
  weighSent,
  weighSource,
  weighVersion,
} from '../lib/weigh-save.ts';
import { checkFields } from '../middleware/check-fields.ts';
import { makeDailyShare } from '../middleware/daily-share.ts';
import { makeSaveGate } from '../middleware/save-gate.ts';
import { refuseHidden, refuseHiddenCopy, refuseOthersOffers } from '../middleware/refuse-hidden.ts';
import { refuseSignedOut, withAccount } from '../middleware/signed-in.ts';
import { forOwner } from '../middleware/verify-owner.ts';
import { makeAccountRouter } from './account-routes.ts';
import { hourlyAccountLimit, hourlyLimit } from './hourly-limit.ts';

type SaveGate = ReturnType<typeof makeSaveGate>;
type DailyShare = ReturnType<typeof makeDailyShare>;

// A project's save and picture fit well inside this.
const SAVE_BODY: BodySize = { mostBytes: 10_000_000 };
// An offered save may take 1 MB, and its text a little more inside JSON.
const OFFER_BODY: BodySize = { mostBytes: 1_200_000 };
// For the calls with no save: a picture is the biggest thing in them.
const SMALL_BODY: BodySize = { mostBytes: 300_000 };

// Reading a list or a picture is quick; a class looking at Planet from one address stays under this.
function addReads(router: Router, { withSave }: SaveGate): void {
  const read = [hourlyLimit(24_000, 'Too many calls. Limit: 24000 per hour.'), refuseWhileUnread];
  // Each of these runs git, and a zip of a full project is slow to make.
  const fewAtOnce = limitOpenCalls({ perCaller: 40, total: 100 });
  const readAtMost = (limit: number) => [
    hourlyLimit(limit, `Too many calls. Limit: ${String(limit)} per hour.`),
    fewAtOnce,
    refuseWhileUnread,
  ];
  // These hand out whole saves.
  const readMuch = readAtMost(2400);
  // Time travel reads these two after each save or step back, and a class shares one address.
  const readVersions = readAtMost(3000);
  const readOffers = readAtMost(3000);
  const byName = refuseHidden('query', 'repoName');
  router.get(
    '/openPR',
    readOffers,
    refuseHidden('query', 'repo'),
    refuseOthersOffers,
    withSave(weighOffers, handleGetOpenPullRequests),
  );
  router.get('/commitHistory', readVersions, byName, handleGetCommits);
  router.get(
    '/getProjectDataAtCommit',
    readMuch,
    byName,
    withSave(weighVersion, handleGetProjectDataWithCommit),
  );
  router.get(
    '/download/:repoName',
    readMuch,
    refuseHidden('params', 'repoName'),
    withSave(weighDownload, handleDownloadProject),
  );
  router.get('/getProjectData', readMuch, byName, withSave(weighNewest, handleGetProjectData));
  router.get('/allRepos', read, handleGetProjects);
  router.get('/maker/:username', read, handleGetMaker);
  router.get('/mine', read, withAccount(handleGetMine));
  router.get('/search', read, handleSearchProjects);
  router.get('/tagManifest', read, handleGetTagManifest);
  router.get('/thumbnail/:repoName', read, refuseHidden('params', 'repoName'), handleGetThumbnail);
}

// Each limit stands before the body is read, so a caller over it costs nothing.
function addNewProjects(router: Router, { checkFirst, withSave }: SaveGate, share: DailyShare) {
  const save = [checkFirst, share.body, jsonBody(SAVE_BODY), checkFields];
  const body = [share.body, jsonBody(SMALL_BODY), checkFields];
  const make = [
    hourlyLimit(240, 'Too many new projects from this IP. Limit: 240 per hour.'),
    hourlyAccountLimit(60, 'Too many new projects from this account. Limit: 60 per hour.'),
    refuseSignedOut,
  ];
  const weighCreate = weighSent('projectData');
  router.post('/create', make, save, withSave(weighCreate, withAccount(handleCreateProject)));
  router.post(
    '/fork',
    make,
    body,
    refuseHidden('body', 'repositoryName'),
    refuseHiddenCopy('repositoryName'),
    share.copy('repositoryName'),
    withSave(weighSource('repositoryName'), withAccount(handleForkProject)),
  );
  router.post(
    '/forkHistory',
    make,
    body,
    refuseHidden('body', 'sourceRepo'),
    refuseHiddenCopy('sourceRepo'),
    share.copy('sourceRepo'),
    withSave(weighSource('sourceRepo'), withAccount(handleForkWithHistory)),
  );
}

function addChanges(router: Router, { checkFirst, withSave }: SaveGate, share: DailyShare): void {
  const save = [checkFirst, share.body, jsonBody(SAVE_BODY), checkFields];
  const offer = [checkFirst, share.body, jsonBody(OFFER_BODY), checkFields];
  const body = [share.body, jsonBody(SMALL_BODY), checkFields];
  // A browser claims every project it has a key for at once.
  const claim = hourlyLimit(600, 'Too many claims from this IP. Limit: 600 per hour.');
  const change = [
    hourlyLimit(1200, 'Too many changes from this IP. Limit: 1200 per hour.'),
    hourlyAccountLimit(300, 'Too many changes from this account. Limit: 300 per hour.'),
  ];
  // A script can make up a new person for each like, so one caller gets only enough for a class.
  const like = hourlyLimit(150, 'Too many likes from this IP. Limit: 150 per hour.');
  // Stops scripted mass publishing, floods of reports, and guessing an owner key.
  const publish = [
    hourlyLimit(150, 'Too many publish requests from this IP. Limit: 150 per hour.'),
    hourlyAccountLimit(10, 'Too many publish requests from this account. Limit: 10 per hour.'),
  ];
  const report = hourlyLimit(60, 'Too many report requests from this IP. Limit: 60 per hour.');
  const toggle = [
    hourlyLimit(150, 'Too many visibility requests from this IP. Limit: 150 per hour.'),
    hourlyAccountLimit(20, 'Too many visibility requests from this account. Limit: 20 per hour.'),
  ];
  const weighEdit = weighSent('projectData');
  const weighOffer = weighSent('updatedProjectData');
  router.put('/edit', change, save, withSave(weighEdit, forOwner(handleEditProject)));
  router.post('/create-pr', change, offer, withSave(weighOffer, forOwner(handleCreatePR)));
  router.post('/closePR', change, body, forOwner(handleCloseOffer));
  router.put('/details', change, body, forOwner(handleChangeDetails));
  router.post('/delete', change, body, forOwner(handleDeleteProject));
  router.post('/like', like, body, handleLikeProject);
  router.post('/publish', publish, body, forOwner(handlePublishProject));
  router.put('/toggleVisibility', toggle, body, forOwner(handleToggleVisibility));
  router.post('/claim', claim, refuseSignedOut, body, withAccount(handleClaim));
  router.post('/report', report, body, handleReportProject);
}

/** Planet's routes, mounted at /api/github. Each call makes new rate limits, so each server counts on its own. */
export function makeProjectRouter(): Router {
  announceGitHostMode();
  // A wrong limit stops the server at its start, not at the first upload.
  readStorageLimit();
  const router = express.Router();
  const gate = makeSaveGate();
  addReads(router, gate);
  // One count for both, so a caller's day covers all they add.
  const share = makeDailyShare();
  addNewProjects(router, gate, share);
  addChanges(router, gate, share);
  router.use('/account', makeAccountRouter());
  return router;
}
