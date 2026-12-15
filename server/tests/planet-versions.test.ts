import { expect, test } from 'vitest';
import { ENTRY, SAVE_FILE, call, publish, startPlanet } from './planet-setup.ts';

/** A second tiny "save file", so a test can tell two versions apart. */
const OTHER_FILE = Buffer.from([0x50, 0x4b, 9, 9]).toString('base64');

function moment(ownerKey: string, message = 'Added a loop') {
  return { ownerKey, message, file: OTHER_FILE, thumbnail: ENTRY.thumbnail };
}

test('a published project has one version', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `GET /planet/versions?id=${id}`);

  expect(reply.body).toMatchObject({
    project: { id, title: 'My song', versions: 1 },
    versions: [{ number: 1, message: '' }],
  });
});

test('saving a moment adds a version, and the list shows the newest first', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));
  const list = await call(routes, `GET /planet/versions?id=${id}`);

  expect(reply).toEqual({ status: 201, body: { number: 2 } });
  expect(list.body).toMatchObject({
    versions: [
      { number: 2, message: 'Added a loop' },
      { number: 1, message: '' },
    ],
  });
});

test('a project opens with its newest version', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);
  await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));

  const reply = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.body).toMatchObject({ file: OTHER_FILE, versions: 2 });
});

test('an older version opens with its own save file', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);
  await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));

  const reply = await call(routes, `GET /planet/version?id=${id}&version=1`);

  expect(reply.body).toMatchObject({ number: 1, file: SAVE_FILE });
});

test.each(['version=3', 'version=0', 'version=one', ''])(
  'a version that is not there answers 404: %s',
  async (query) => {
    const routes = startPlanet();
    const { id } = await publish(routes);

    const reply = await call(routes, `GET /planet/version?id=${id}&${query}`);

    expect(reply.status).toBe(404);
  },
);

test('saving a moment with the wrong key answers 403 and adds nothing', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `POST /planet/save?id=${id}`, moment('guess'));
  const list = await call(routes, `GET /planet/versions?id=${id}`);

  expect(reply.status).toBe(403);
  expect(list.body).toMatchObject({ project: { versions: 1 } });
});

test.each([
  ['no message', '  '],
  ['a message too long', 'a'.repeat(101)],
])('saving a moment refuses %s', async (_name, message) => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey, message));

  expect(reply).toEqual({ status: 400, body: { error: 'bad-message' } });
});

test('an update puts its save file in place of the newest version, and adds none', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  await call(routes, `POST /planet/update?id=${id}`, { ...ENTRY, file: OTHER_FILE, ownerKey });
  const list = await call(routes, `GET /planet/versions?id=${id}`);
  const newest = await call(routes, `GET /planet/version?id=${id}&version=1`);

  expect(list.body).toMatchObject({ project: { versions: 1 } });
  expect(newest.body).toMatchObject({ file: OTHER_FILE });
});

test('a remix records the version it came from and the title of its source', async () => {
  const routes = startPlanet();
  const original = await publish(routes, 'Original');
  await call(routes, `POST /planet/save?id=${original.id}`, moment(original.ownerKey));

  const reply = await call(routes, `POST /planet/remix?id=${original.id}&version=1`, ENTRY);
  const { id } = reply.body as { id: string };
  const remix = await call(routes, `GET /planet/project?id=${id}`);

  expect(remix.body).toMatchObject({
    remixedFrom: original.id,
    remixedFromVersion: 1,
    remixedFromTitle: 'Original',
  });
});

test('a remix with no version comes from the newest', async () => {
  const routes = startPlanet();
  const original = await publish(routes, 'Original');
  await call(routes, `POST /planet/save?id=${original.id}`, moment(original.ownerKey));

  const reply = await call(routes, `POST /planet/remix?id=${original.id}`, ENTRY);
  const { id } = reply.body as { id: string };
  const remix = await call(routes, `GET /planet/project?id=${id}`);

  expect(remix.body).toMatchObject({ remixedFromVersion: 2 });
});

test('a remix of a version that is not there answers 404', async () => {
  const routes = startPlanet();
  const original = await publish(routes);

  const reply = await call(routes, `POST /planet/remix?id=${original.id}&version=5`, ENTRY);

  expect(reply.status).toBe(404);
});

test('a saved moment counts toward PLANET_MAX_BYTES', async () => {
  // Room for one test entry, about 40 bytes, but not for a second save file beside it.
  const routes = startPlanet({ PLANET_MAX_BYTES: '50' });
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));

  expect(reply).toEqual({ status: 507, body: { error: 'planet-full' } });
});

test('one IP address can save 60 moments an hour, then gets 429', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);
  for (let count = 1; count <= 60; count++) {
    await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));
  }

  const reply = await call(routes, `POST /planet/save?id=${id}`, moment(ownerKey));

  expect(reply.status).toBe(429);
});
