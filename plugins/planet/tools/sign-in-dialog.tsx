import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import { recoverAccount, signIn, signUp } from '../account-calls';
import type { Session, SessionWithCode } from '../account-calls';
import type { Answer } from '../planet-request';
import type { WaitingTask } from '../planet-state';
import { keepSession } from './account-tasks';
import { FormStatus } from './form-status';
import { checkNewPassword } from './password-box';
import { RecoveryCodeDialog } from './recovery-code-dialog';
import { SignInFields } from './sign-in-fields';
import type { SignInStep, Typed } from './sign-in-fields';
import type { Planet } from './use-planet';
import { useSending } from './use-sending';

// Sends what the step asks for. Only a new account and a used recovery code give a code to keep.
function sendStep(
  { server }: Planet,
  step: SignInStep,
  { username, password, recoveryCode }: Typed,
): Promise<Answer<Session | SessionWithCode>> {
  if (step === 'signUp') return signUp(server, { username, password });
  if (step === 'signIn') return signIn(server, { username, password });
  return recoverAccount(server, { username, recoveryCode, newPassword: password });
}

// The text key of what is still missing, or null when the step can be sent.
function findMissing(step: SignInStep, { username, password, recoveryCode }: Typed): string | null {
  if (username === '' || password === '') return 'problems.emptyBox';
  if (step === 'recover' && recoveryCode === '') return 'problems.emptyBox';
  return step === 'signIn' ? null : checkNewPassword(password);
}

function StepTabs({ planet, step, go }: StepProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`account.${key}`);
  const steps: SignInStep[] = ['signIn', 'signUp'];
  return (
    <div className="planet-tabs" role="group" aria-label={find('title')}>
      {steps.map((each) => (
        <button
          key={each}
          type="button"
          aria-pressed={each === step}
          onClick={() => {
            go(each);
          }}
        >
          {find(each)}
        </button>
      ))}
    </div>
  );
}

type StepProps = { planet: Planet; step: SignInStep; go: (step: SignInStep) => void };

// Forgot your password? under sign in, and the way back from it.
function OtherStep({ planet, step, go }: StepProps): ReactNode {
  if (step === 'signUp') return null;
  const other = step === 'signIn' ? 'recover' : 'signIn';
  return (
    <button
      type="button"
      className="planet-link"
      onClick={() => {
        go(other);
      }}
    >
      {planet.api.text.find(step === 'signIn' ? 'account.forgot' : 'account.backToSignIn')}
    </button>
  );
}

function StepNote({ planet, step }: Pick<StepProps, 'planet' | 'step'>): ReactNode {
  if (step === 'signIn') return null;
  const key = step === 'signUp' ? 'account.signUpNote' : 'account.recoverNote';
  return <p className="planet-note">{planet.api.text.find(key)}</p>;
}

// What is typed, where the dialog is, and sending it. `take` gets the new session.
function useSignIn(planet: Planet, take: (session: Session | SessionWithCode) => void) {
  const [step, setStep] = useState<SignInStep>('signIn');
  const username = planet.memory.account?.username ?? '';
  const [typed, setTyped] = useState<Typed>({ username, password: '', recoveryCode: '' });
  const { problem, isSending, send, setProblem } = useSending();
  const go = (next: SignInStep) => {
    setProblem(null);
    setStep(next);
  };
  const press = () => {
    const missing = findMissing(step, typed);
    if (missing === null) void send(() => sendStep(planet, step, typed), take);
    else setProblem(missing);
  };
  return { step, go, typed, setTyped, problem, isSending, press };
}

type FormProps = { planet: Planet; take: (session: Session | SessionWithCode) => void };

function SignInForm({ planet, take }: FormProps): ReactNode {
  const { step, go, typed, setTyped, problem, isSending, press } = useSignIn(planet, take);
  // Only a session that ended leaves a username behind.
  const why = planet.memory.account === null ? 'why' : 'sessionEnded';
  const find = (key: string) => planet.api.text.find(`account.${key}`);
  const isRecovering = step === 'recover';
  return (
    <DialogBox
      role="dialog"
      title={find(isRecovering ? 'forgot' : 'title')}
      confirm={{ words: find(isRecovering ? 'setPassword' : step), press }}
      cancel={{
        words: planet.api.text.find('trackDialog.cancel'),
        press: () => {
          // The server may already have made the account, and it gives the recovery code only once.
          if (!isSending) planet.state.closeSignIn();
        },
      }}
    >
      <div className="planet-form">
        {!isRecovering && <p className="planet-quiet">{find(why)}</p>}
        {!isRecovering && <StepTabs planet={planet} step={step} go={go} />}
        <SignInFields api={planet.api} step={step} typed={typed} change={setTyped} />
        <OtherStep planet={planet} step={step} go={go} />
        <StepNote planet={planet} step={step} />
        <FormStatus api={planet.api} problem={problem} isSending={isSending} />
      </div>
    </DialogBox>
  );
}

/** Sign in, Create account or Forgot your password, then the recovery code when there is a new one. It opens only when
 * something needs an account, and then does what the person was doing. */
export function SignInDialog({ planet, then }: { planet: Planet; then: WaitingTask }): ReactNode {
  const [made, setMade] = useState<SessionWithCode | null>(null);
  const finish = () => {
    planet.state.closeSignIn();
    planet.carryOn(then);
  };
  const take = (session: Session | SessionWithCode) => {
    if ('recoveryCode' in session) setMade(session);
    keepSession(planet.state, session);
    if (!('recoveryCode' in session)) finish();
  };
  if (made !== null) return <RecoveryCodeDialog api={planet.api} made={made} close={finish} />;
  return <SignInForm planet={planet} take={take} />;
}
