import { expect, test } from 'vitest';
import { planet } from '../routes/planet.ts';
import { ENTRY, SAVE_FILE, call, publish, startPlanet } from './planet-setup.ts';

test('Planet is off until PLANET=on', () => {
  expect(planet.makeRoutes({})).toBeNull();
});

test('publish gives back an id and a secret owner key', async () => {
  const routes = startPlanet();

  const reply = await call(routes, 'POST /planet/publish', ENTRY);

  const { id, ownerKey } = reply.body as { id: unknown; ownerKey: unknown };

  expect(reply.status).toBe(201);
  expect(typeof id).toBe('string');
  expect(typeof ownerKey).toBe('string');
});

test('a published project opens with its words, its tags in lower case, and its save file', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.status).toBe(200);
  expect(reply.body).toMatchObject({
    id,
    title: 'My song',
    description: 'A short tune',
    tags: ['drums', 'loop'],
    thumbnail: ENTRY.thumbnail,
    remixedFrom: null,
    remixes: 0,
    file: SAVE_FILE,
  });
});

test('the owner key is never shown to others', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `GET /planet/project?id=${id}`);

  expect(JSON.stringify(reply.body)).not.toContain(ownerKey);
});

test('a project that is not there answers 404', async () => {
  const reply = await call(startPlanet(), 'GET /planet/project?id=nothing');

  expect(reply.status).toBe(404);
});

test.each([
  ['an empty title', { ...ENTRY, title: '  ' }, 'bad-title'],
  ['a title too long', { ...ENTRY, title: 'a'.repeat(81) }, 'bad-title'],
  ['a description too long', { ...ENTRY, description: 'a'.repeat(1001) }, 'bad-description'],
  ['too many tags', { ...ENTRY, tags: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'bad-tags'],
  ['a tag with a space', { ...ENTRY, tags: ['two words'] }, 'bad-tags'],
  ['no save file', { ...ENTRY, file: null }, 'bad-file'],
  ['a save file that is not base64', { ...ENTRY, file: 'not base64!' }, 'bad-file'],
  [
    'a save file that is not a zip',
    { ...ENTRY, file: Buffer.from('{}').toString('base64') },
    'bad-file',
  ],
  [
    'a save file too big',
    { ...ENTRY, file: Buffer.alloc(3_000_001, 0x50).toString('base64') },
    'bad-file',
  ],
  ['a JPEG thumbnail', { ...ENTRY, thumbnail: 'data:image/jpeg;base64,AAAA' }, 'bad-thumbnail'],
  [
    'a "PNG" that is not one',
    { ...ENTRY, thumbnail: 'data:image/png;base64,AAAA' },
    'bad-thumbnail',
  ],
  [
    'a thumbnail too big',
    { ...ENTRY, thumbnail: `${ENTRY.thumbnail}${'A'.repeat(150_000)}` },
    'bad-thumbnail',
  ],
])('publish refuses %s', async (_name, body, error) => {
  const reply = await call(startPlanet(), 'POST /planet/publish', body);

  expect(reply).toEqual({ status: 400, body: { error } });
});

test('publish takes no thumbnail', async () => {
  const reply = await call(startPlanet(), 'POST /planet/publish', { ...ENTRY, thumbnail: null });

  expect(reply.status).toBe(201);
});

test('the list shows the newest first, without the save files', async () => {
  const routes = startPlanet();
  await publish(routes, 'First');
  await publish(routes, 'Second');

  const reply = await call(routes, 'GET /planet/projects');

  expect(reply.body).toMatchObject({
    projects: [{ title: 'Second' }, { title: 'First' }],
    hasMore: false,
  });
  expect(JSON.stringify(reply.body)).not.toContain(SAVE_FILE);
});

test('the list finds words in the title or description', async () => {
  const routes = startPlanet();
  await publish(routes, 'Rain song');
  await publish(routes, 'Square spiral');

  const reply = await call(routes, 'GET /planet/projects?text=rain');

  expect(reply.body).toMatchObject({ projects: [{ title: 'Rain song' }] });
});

test('a % in the words is only a %, not "anything"', async () => {
  const routes = startPlanet();
  await publish(routes, 'Rain song');

  const reply = await call(routes, 'GET /planet/projects?text=%25');

  expect(reply.body).toMatchObject({ projects: [] });
});

test('the list finds a tag', async () => {
  const routes = startPlanet();
  await publish(routes);
  await call(routes, 'POST /planet/publish', { ...ENTRY, title: 'Other', tags: ['art'] });

  const reply = await call(routes, 'GET /planet/projects?tag=ART');

  expect(reply.body).toMatchObject({ projects: [{ title: 'Other' }] });
});

test('the list comes in pages of 12', async () => {
  const routes = startPlanet();
  for (let count = 1; count <= 13; count++) await publish(routes, `Song ${String(count)}`);

  const first = await call(routes, 'GET /planet/projects');
  const second = await call(routes, 'GET /planet/projects?page=2');

  expect(first.body).toMatchObject({ hasMore: true });
  expect(second.body).toMatchObject({ projects: [{ title: 'Song 1' }], hasMore: false });
});

test.each(['page=0', 'page=two', 'order=oldest', 'tag=two%20words', `text=${'a'.repeat(101)}`])(
  'the list refuses %s',
  async (query) => {
    const reply = await call(startPlanet(), `GET /planet/projects?${query}`);

    expect(reply.status).toBe(400);
  },
);

test('a remix records the project it came from', async () => {
  const routes = startPlanet();
  const original = await publish(routes, 'Original');

  const reply = await call(routes, `POST /planet/remix?id=${original.id}`, {
    ...ENTRY,
    title: 'Remix',
  });
  const { id } = reply.body as { id: string };
  const remix = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.status).toBe(201);
  expect(remix.body).toMatchObject({ title: 'Remix', remixedFrom: original.id });
});

test('a remix of a project that is not there answers 404', async () => {
  const reply = await call(startPlanet(), 'POST /planet/remix?id=nothing', ENTRY);

  expect(reply.status).toBe(404);
});

test('the most remixed project comes first when asked', async () => {
  const routes = startPlanet();
  const loved = await publish(routes, 'Loved');
  await publish(routes, 'Newer');
  await call(routes, `POST /planet/remix?id=${loved.id}`, { ...ENTRY, title: 'Remix' });

  const reply = await call(routes, 'GET /planet/projects?order=remixed');
  const { projects } = reply.body as { projects: unknown[] };

  expect(projects[0]).toMatchObject({ title: 'Loved', remixes: 1 });
});

test('one IP address can publish 20 times an hour, then gets 429', async () => {
  const routes = startPlanet();
  for (let count = 1; count <= 20; count++) await publish(routes);

  const tooMany = await call(routes, 'POST /planet/publish', ENTRY);
  const otherAddress = await call(routes, 'POST /planet/publish', ENTRY, '10.0.0.2');

  expect(tooMany.status).toBe(429);
  expect(otherAddress.status).toBe(201);
});

test('a full Planet refuses new projects with planet-full', async () => {
  // Room for one test entry: its 5-byte save file and its small picture.
  const routes = startPlanet({ PLANET_MAX_BYTES: '60' });
  await publish(routes);

  const reply = await call(routes, 'POST /planet/publish', ENTRY);

  expect(reply).toEqual({ status: 507, body: { error: 'planet-full' } });
});

test('a PLANET_MAX_BYTES that is not a number stops the server from starting', () => {
  expect(() => startPlanet({ PLANET_MAX_BYTES: 'lots' })).toThrow('PLANET_MAX_BYTES');
});
