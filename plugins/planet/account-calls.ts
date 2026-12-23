import type { ServerCheckService } from '../server-check/services';
import { askPlanet, checked } from './planet-request';
import type { Answer } from './planet-request';
import { fieldsOf } from './read-fields';
import { readOwnProjects } from './read-projects';
import type { OwnProject } from './read-projects';

/** A new session: the username as Planet writes it, and the token that proves who is calling. */
export type Session = { username: string; token: string };

/** A new session with the recovery code that comes with it, which the server never shows again. */
export type SessionWithCode = Session & { recoveryCode: string };

function readSession(value: unknown): Session | undefined {
  const { username, token } = fieldsOf(value) ?? {};
  if (typeof username !== 'string' || typeof token !== 'string') return undefined;
  return { username, token };
}

function readSessionWithCode(value: unknown): SessionWithCode | undefined {
  const session = readSession(value);
  const recoveryCode = fieldsOf(value)?.recoveryCode;
  if (session === undefined || typeof recoveryCode !== 'string') return undefined;
  return { ...session, recoveryCode };
}

const done = (): true => true;

function post(server: ServerCheckService, name: string, body: object, token?: string) {
  return askPlanet(server, { path: `/account/${name}`, method: 'POST', body, token });
}

/** Makes an account and signs in to it. */
export async function signUp(
  server: ServerCheckService,
  typed: { username: string; password: string },
): Promise<Answer<SessionWithCode>> {
  return checked(await post(server, 'signUp', typed), readSessionWithCode);
}

/** Signs in to an account. */
export async function signIn(
  server: ServerCheckService,
  typed: { username: string; password: string },
): Promise<Answer<Session>> {
  return checked(await post(server, 'signIn', typed), readSession);
}

/** Sets a new password with the recovery code, and signs in. The code is used up, so a new one comes back. */
export async function recoverAccount(
  server: ServerCheckService,
  typed: { username: string; recoveryCode: string; newPassword: string },
): Promise<Answer<SessionWithCode>> {
  return checked(await post(server, 'recover', typed), readSessionWithCode);
}

/** Ends this session on the server. */
export async function signOut(server: ServerCheckService, token: string): Promise<Answer<true>> {
  return checked(await post(server, 'signOut', {}, token), done);
}

/** Changes the password. Every session ends, and a new one starts here. */
export async function changePassword(
  server: ServerCheckService,
  typed: { password: string; newPassword: string },
  token: string,
): Promise<Answer<Session>> {
  return checked(await post(server, 'changePassword', typed, token), readSession);
}

/** Deletes the account and its projects from Planet. */
export async function deleteAccount(
  server: ServerCheckService,
  password: string,
  token: string,
): Promise<Answer<true>> {
  return checked(await post(server, 'delete', { password }, token), done);
}

/** Makes a project from before accounts the signed-in person's, with its owner key. The key then stops working. */
export async function claimProject(
  server: ServerCheckService,
  old: { repoName: string; key: string },
  token: string,
): Promise<Answer<true>> {
  return checked(
    await askPlanet(server, { path: '/claim', method: 'POST', body: old, token }),
    done,
  );
}

/** Every project of the signed-in account, hidden ones too. */
export async function listOwnProjects(
  server: ServerCheckService,
  token: string,
): Promise<Answer<OwnProject[]>> {
  return checked(await askPlanet(server, { path: '/mine', token }), readOwnProjects);
}
