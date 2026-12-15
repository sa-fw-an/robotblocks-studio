import { expect, test } from 'vitest';
import { ENTRY, SAVE_FILE, call, publish, startPlanet } from './planet-setup.ts';

const ADMIN = { ADMIN_KEY: 'admin-secret' };

test('the owner key updates the project', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/update?id=${id}`, {
    ...ENTRY,
    title: 'New',
    ownerKey,
  });
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.status).toBe(200);
  expect(project.body).toMatchObject({ title: 'New' });
});

test('an update with the wrong key answers 403 and changes nothing', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `POST /planet/update?id=${id}`, {
    ...ENTRY,
    title: 'New',
    ownerKey: 'guess',
  });
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.status).toBe(403);
  expect(project.body).toMatchObject({ title: 'My song' });
});

test('an update is checked like a publish', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/update?id=${id}`, {
    ...ENTRY,
    title: '',
    ownerKey,
  });

  expect(reply).toEqual({ status: 400, body: { error: 'bad-title' } });
});

test('an update that would make Planet too big answers planet-full and changes nothing', async () => {
  // Room for one test entry, about 40 bytes, but not for a save file 30 bytes bigger.
  const routes = startPlanet({ PLANET_MAX_BYTES: '60' });
  const { id, ownerKey } = await publish(routes);
  const biggerFile = Buffer.concat([Buffer.from(SAVE_FILE, 'base64'), Buffer.alloc(30)]);

  const reply = await call(routes, `POST /planet/update?id=${id}`, {
    ...ENTRY,
    title: 'New',
    file: biggerFile.toString('base64'),
    ownerKey,
  });
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply).toEqual({ status: 507, body: { error: 'planet-full' } });
  expect(project.body).toMatchObject({ title: 'My song' });
});

test('an update counts the room its old version frees', async () => {
  const routes = startPlanet({ PLANET_MAX_BYTES: '60' });
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/update?id=${id}`, { ...ENTRY, ownerKey });

  expect(reply.status).toBe(200);
});

test('the owner key deletes the project', async () => {
  const routes = startPlanet();
  const { id, ownerKey } = await publish(routes);

  const reply = await call(routes, `POST /planet/delete?id=${id}`, { ownerKey });
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(reply.status).toBe(200);
  expect(project.status).toBe(404);
});

test('a delete with no key answers 403', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `POST /planet/delete?id=${id}`, {});

  expect(reply.status).toBe(403);
});

test('a delete of a project that is not there answers 404', async () => {
  const reply = await call(startPlanet(), 'POST /planet/delete?id=nothing', { ownerKey: 'x' });

  expect(reply.status).toBe(404);
});

test('a project reported by 3 different people is hidden', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  for (const ip of ['10.0.0.1', '10.0.0.2', '10.0.0.3']) {
    await call(routes, `POST /planet/report?id=${id}`, undefined, ip);
  }
  const project = await call(routes, `GET /planet/project?id=${id}`);
  const list = await call(routes, 'GET /planet/projects');

  expect(project.status).toBe(404);
  expect(list.body).toMatchObject({ projects: [] });
});

test('one person reporting many times counts once', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  for (let count = 1; count <= 3; count++) await call(routes, `POST /planet/report?id=${id}`);
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(project.status).toBe(200);
});

test('reports from addresses in one IPv6 /64 count once', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:2::3']) {
    await call(routes, `POST /planet/report?id=${id}`, undefined, ip);
  }
  const project = await call(routes, `GET /planet/project?id=${id}`);

  expect(project.status).toBe(200);
});

test('one IP address can report 20 times an hour, then gets 429', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);
  for (let count = 1; count <= 20; count++) await call(routes, `POST /planet/report?id=${id}`);

  const reply = await call(routes, `POST /planet/report?id=${id}`);

  expect(reply.status).toBe(429);
});

test('the owner can still delete a hidden project', async () => {
  const routes = startPlanet(ADMIN);
  const { id, ownerKey } = await publish(routes);
  await call(routes, `POST /planet/hide?id=${id}`, { adminKey: 'admin-secret' });

  const reply = await call(routes, `POST /planet/delete?id=${id}`, { ownerKey });

  expect(reply.status).toBe(200);
});

test('the admin key hides a project, and unhides it', async () => {
  const routes = startPlanet(ADMIN);
  const { id } = await publish(routes);

  await call(routes, `POST /planet/hide?id=${id}`, { adminKey: 'admin-secret' });
  const hidden = await call(routes, `GET /planet/project?id=${id}`);
  await call(routes, `POST /planet/unhide?id=${id}`, { adminKey: 'admin-secret' });
  const shown = await call(routes, `GET /planet/project?id=${id}`);

  expect(hidden.status).toBe(404);
  expect(shown.status).toBe(200);
});

test('a wrong admin key answers 403', async () => {
  const routes = startPlanet(ADMIN);
  const { id } = await publish(routes);

  const reply = await call(routes, `POST /planet/hide?id=${id}`, { adminKey: 'guess' });

  expect(reply.status).toBe(403);
});

test('with no ADMIN_KEY set, nobody can hide a project', async () => {
  const routes = startPlanet();
  const { id } = await publish(routes);

  const reply = await call(routes, `POST /planet/hide?id=${id}`, { adminKey: '' });

  expect(reply.status).toBe(403);
});
