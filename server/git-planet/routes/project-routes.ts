import express from 'express';
import type { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { handleCreateBranch } from '../controllers/create-branch.ts';
import { handleCreateProject } from '../controllers/create-project.ts';
import { handleDownloadProject } from '../controllers/download-project.ts';
import { handleEditProject } from '../controllers/edit-project.ts';
import { handleForkProject } from '../controllers/fork-project.ts';
import { handleForkWithHistory } from '../controllers/fork-with-history.ts';
import { handleGetCommits } from '../controllers/get-commits.ts';
import { handleGetProjectData } from '../controllers/get-project-data.ts';
import { handleGetProjectDataWithCommit } from '../controllers/get-project-data-with-commit.ts';
import { handleGetProjectDetails } from '../controllers/get-project-details.ts';
import { handleGetProjects } from '../controllers/get-projects.ts';
import { handleGetOpenPullRequests } from '../controllers/get-pull-request.ts';
import { handleGetTagManifest } from '../controllers/get-tag-manifest.ts';
import { handleGetThumbnail } from '../controllers/get-thumbnail.ts';
import { handleGetLikeCount, handleLikeProject } from '../controllers/like-project.ts';
import { handlePublishProject } from '../controllers/publish-project.ts';
import { handleCreatePR } from '../controllers/pull-request.ts';
import { handleReportProject } from '../controllers/report-project.ts';
import { handleSearchProjects } from '../controllers/search-projects.ts';
import { handleToggleVisibility } from '../controllers/toggle-visibility.ts';
import { announceGitHostMode } from '../lib/choose-git-host.ts';
import { verifyOwner } from '../middleware/verify-owner.ts';

const ONE_HOUR_MS = 60 * 60 * 1000;
// A project's save and picture fit well inside this.
const MOST_BODY_SIZE = '10mb';
// One home or phone often holds a whole IPv6 /64, so it counts as one caller, as in the rest of the server.
const IPV6_SUBNET = 64;

/** At most `limit` calls an hour from one caller, then 429 with `error`. */
function hourlyLimit(limit: number, error: string) {
  return rateLimit({
    windowMs: ONE_HOUR_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    ipv6Subnet: IPV6_SUBNET,
    message: { error },
  });
}

/** Planet's routes, mounted at /api/github. Each call makes new rate limits, so each server counts on its own. */
export function makeProjectRouter(): Router {
  announceGitHostMode();
  const router = express.Router();
  router.use(express.json({ limit: MOST_BODY_SIZE }));
  // Stops scripted mass publishing, floods of reports, and guessing an owner key.
  const publishLimiter = hourlyLimit(
    10,
    'Too many publish requests from this IP. Limit: 10 per hour.',
  );
  const reportLimiter = hourlyLimit(5, 'Too many report requests from this IP. Limit: 5 per hour.');
  const toggleLimiter = hourlyLimit(
    20,
    'Too many visibility requests from this IP. Limit: 20 per hour.',
  );
  router.post('/create', handleCreateProject);
  router.post('/fork', handleForkProject);
  router.post('/forkHistory', handleForkWithHistory);
  router.put('/edit', verifyOwner, handleEditProject);
  router.post('/create-pr', handleCreatePR);
  router.get('/openPR', handleGetOpenPullRequests);
  router.get('/commitHistory', handleGetCommits);
  router.get('/getProjectDataAtCommit', handleGetProjectDataWithCommit);
  router.get('/getProjectData', handleGetProjectData);
  router.get('/allRepos', handleGetProjects);
  router.get('/search', handleSearchProjects);
  router.get('/tagManifest', handleGetTagManifest);
  router.get('/project/:repoName', handleGetProjectDetails);
  router.post('/like', handleLikeProject);
  router.get('/likes/:repoName', handleGetLikeCount);
  router.post('/createBranch', handleCreateBranch);
  router.get('/thumbnail/:repoName', handleGetThumbnail);
  router.get('/download/:repoName', handleDownloadProject);
  router.post('/publish', publishLimiter, verifyOwner, handlePublishProject);
  router.put('/toggleVisibility', toggleLimiter, handleToggleVisibility);
  router.post('/report', reportLimiter, handleReportProject);
  return router;
}
