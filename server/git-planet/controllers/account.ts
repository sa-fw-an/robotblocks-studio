import type { Request, Response } from 'express';
import { callerGroup } from '../../caller-group.ts';
import { AccountProblem } from '../lib/account-problem.ts';
import { toUsername } from '../lib/account-rules.ts';
import { answerFailure } from '../lib/answer-failure.ts';
import { textField } from '../lib/request-fields.ts';
import { withAccount } from '../middleware/signed-in.ts';
import { changePassword, createAccount, recoverAccount } from '../services/accounts.ts';
import type { CheckPassword } from '../services/check-password.ts';
import { deleteAccount } from '../services/delete-account.ts';
import { endSession, startSession } from '../services/sessions.ts';
import type { SignedIn } from '../services/sessions.ts';

const usernameIn = (req: Request) => toUsername(textField(req.body, 'username') ?? '');
const textIn = (req: Request, name: string) => textField(req.body, name) ?? '';

// Sends what `work` gives, or the code of what was wrong. What was typed is never sent back or logged.
async function answer(res: Response, where: string, work: () => Promise<object>): Promise<void> {
  try {
    res.json(await work());
  } catch (error) {
    if (error instanceof AccountProblem) res.status(error.status).json({ error: error.message });
    else answerFailure(res, where, error, 'Internal server error');
  }
}

/** GET /account/me: the name of the account a token belongs to. */
export const handleMe = withAccount((_req, res, { username }) => {
  res.json({ username });
});

/** POST /account/signOut: ends the session the call came with. */
export const handleSignOut = withAccount((_req, res, { tokenHash }) => {
  endSession(tokenHash);
  res.json({ success: true });
});

/** The handlers of the /account routes that take a password. `checkPassword` keeps count of the wrong ones. */
export function makeAccountHandlers(checkPassword: CheckPassword) {
  const checkOwn = (req: Request, { username }: SignedIn) =>
    checkPassword({
      caller: callerGroup(req.ip ?? ''),
      username,
      password: textIn(req, 'password'),
    });
  return {
    signUp: (req: Request, res: Response) =>
      answer(res, 'signUp', () => createAccount(usernameIn(req), textIn(req, 'password'))),

    signIn: (req: Request, res: Response) =>
      answer(res, 'signIn', async () => {
        const username = usernameIn(req);
        const caller = callerGroup(req.ip ?? '');
        const password = textIn(req, 'password');
        const accountId = await checkPassword({ caller, username, password });
        return { username, token: startSession(accountId) };
      }),

    recover: (req: Request, res: Response) =>
      answer(res, 'recover', () =>
        recoverAccount(usernameIn(req), textIn(req, 'recoveryCode'), textIn(req, 'newPassword')),
      ),

    // Both ask for the password again: whoever finds a browser signed in can't take the account over.
    changePassword: withAccount((req, res, account) =>
      answer(res, 'changePassword', async () => {
        await checkOwn(req, account);
        return changePassword(account.accountId, account.username, textIn(req, 'newPassword'));
      }),
    ),

    deleteAccount: withAccount((req, res, account) =>
      answer(res, 'deleteAccount', async () => {
        await checkOwn(req, account);
        await deleteAccount(account.accountId);
        return { success: true };
      }),
    ),
  };
}
