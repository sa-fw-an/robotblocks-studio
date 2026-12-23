import { beforeEach, expect, test, vi } from 'vitest';
import { makeGitHubClient } from '../../git-planet/lib/github-client.ts';

// The real client runs here, with nothing behind it: every call it makes ends in this function.
const answerCall = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', answerCall);
vi.mock('../../git-planet/config/git-config.ts', () => ({ config: { installationId: '2' } }));
vi.mock('../../git-planet/lib/generate-jwt.ts', () => ({ generateAppJWT: () => 'a.b.c' }));

const HOUR_MS = 60 * 60 * 1000;
const READ_REPO = 'GET /repos/{owner}/{repo}';
const song = { owner: 'test-org', repo: 'song' };

function reply(status: number, body: object, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers });
}

beforeEach(() => {
  answerCall.mockReset();
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
});

const inAnHour = String(Math.floor((Date.now() + HOUR_MS) / 1000));

test.each([
  ['used up calls', 403, 'Limit', { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': inAnHour }],
  ['too many at once', 403, 'You have exceeded a secondary rate limit', {}],
  ['a wait asked for', 429, 'Slow down', { 'retry-after': '60' }],
  ['an outage', 502, 'Bad Gateway', {}],
])('%s is busy at once, with no second try', async (_name, status, message, headers) => {
  answerCall.mockImplementation(() => Promise.resolve(reply(status, { message }, { ...headers })));

  await expect(makeGitHubClient('token').request(READ_REPO, song)).rejects.toMatchObject({
    status: 503,
    message: 'busy',
  });
  expect(answerCall).toHaveBeenCalledTimes(1);
});

test('no way to reach GitHub is busy too', async () => {
  answerCall.mockRejectedValue(new TypeError('fetch failed'));

  await expect(makeGitHubClient('token').request(READ_REPO, song)).rejects.toMatchObject({
    status: 503,
  });
});

test.each([403, 404, 422])('a refusal with %i stays what it is', async (status) => {
  const left = { 'x-ratelimit-remaining': '4999' };
  answerCall.mockResolvedValue(reply(status, { message: 'Not allowed' }, left));

  await expect(makeGitHubClient('token').request(READ_REPO, song)).rejects.toMatchObject({
    status,
  });
});

test('a call that says so does not follow a repo that was moved', async () => {
  const moved = { location: 'https://api.github.com/repositories/7' };
  answerCall.mockResolvedValue(reply(307, {}, moved));
  const client = makeGitHubClient('token');

  const { status } = await client.request('DELETE /repos/{owner}/{repo}', {
    ...song,
    request: { redirect: 'manual' },
  });

  expect(status).toBe(307);
  expect(answerCall.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' });
  expect(answerCall.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
});

function tokenReply(token: string, minutesLeft = 60): Response {
  return reply(201, {
    token,
    expires_at: new Date(Date.now() + minutesLeft * 60_000).toISOString(),
  });
}

// A new copy each time, so no other test has filled in the kept token.
async function freshTokenGetter() {
  vi.resetModules();
  return (await import('../../git-planet/services/get-token.ts')).getInstallationToken;
}

test('one token serves every call, also the ones that ask at the same time', async () => {
  const getInstallationToken = await freshTokenGetter();
  answerCall.mockResolvedValueOnce(tokenReply('first'));

  const atOnce = await Promise.all([getInstallationToken(), getInstallationToken()]);
  const later = await getInstallationToken();

  expect([...atOnce, later]).toEqual(['first', 'first', 'first']);
  expect(answerCall).toHaveBeenCalledTimes(1);
  expect(answerCall.mock.calls[0]?.[1]?.headers).toMatchObject({ authorization: 'bearer a.b.c' });
});

test('a token with only a few minutes left is renewed', async () => {
  const getInstallationToken = await freshTokenGetter();
  answerCall.mockResolvedValueOnce(tokenReply('old', 4));
  answerCall.mockResolvedValueOnce(tokenReply('new', 60));

  expect(await getInstallationToken()).toBe('old');
  expect(await getInstallationToken()).toBe('new');
});

test('a token that could not be fetched is asked for again on the next call', async () => {
  const getInstallationToken = await freshTokenGetter();
  answerCall.mockResolvedValueOnce(reply(500, { message: 'Oops' }));
  await expect(getInstallationToken()).rejects.toMatchObject({ status: 503 });

  answerCall.mockResolvedValueOnce(tokenReply('works'));
  expect(await getInstallationToken()).toBe('works');
});
