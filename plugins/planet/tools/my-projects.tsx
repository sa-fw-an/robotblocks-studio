import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { bringOwnProjects, readSession } from '../own-projects';
import { findTracked, isWaiting, myProjects } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { EmptyState, LoadingCards } from './empty-state';
import { ExploreProblem } from './explore-problem';
import type { Dialog } from './planet-dialogs';
import { BackToList, usePhoneScreens } from './phone-screens';
import { ProjectBlocks } from './project-blocks';
import { StandInPicture } from './stand-in-picture';
import { ProjectPicture } from './project-picture';
import { TimeTravel } from './time-travel';
import { useAsked } from './use-asked';
import { useProjectPicture } from './use-picture';
import type { Planet } from './use-planet';

type MineProps = { planet: Planet; ask: (dialog: Dialog) => void };

function statusOf(planet: Planet, mine: MyProject): string {
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  if (isWaiting(mine)) return find('waiting');
  if (mine.account === null) return find('unclaimed');
  return find(mine.isShown ? 'shown' : 'hidden');
}

type CardProps = {
  planet: Planet;
  mine: MyProject;
  isPicked: boolean;
  pick: (card: HTMLElement) => void;
};

// The picture is the one Planet keeps, sent when the project was tracked, shared or remixed.
function MineCard({ planet, mine, isPicked, pick }: CardProps): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  const picture = useProjectPicture(planet.parts, mine.repoName, !isWaiting(mine));
  const isOpenHere = mine.project === planet.api.program.read().id;
  return (
    <li>
      <button
        type="button"
        className="planet-card"
        aria-pressed={isPicked}
        onClick={(event) => {
          pick(event.currentTarget);
          planet.state.showTimeTravel(mine.repoName);
        }}
      >
        <ProjectPicture
          {...picture}
          alt={find('card.pictureAlt').replace('{title}', () => mine.title)}
        >
          {isWaiting(mine) ? (
            <StandInPicture id={mine.repoName} />
          ) : (
            <ProjectBlocks parts={planet.parts} repoName={mine.repoName} />
          )}
        </ProjectPicture>
        <span className="planet-card-body">
          <strong className="planet-card-title" dir="auto">
            {mine.title}
          </strong>
          <span className="planet-card-meta">{statusOf(planet, mine)}</span>
          {isOpenHere && <span className="planet-badge">{find('mineList.openHere')}</span>}
          {mine.offers > 0 && (
            <span className="planet-badge">
              {find('mineList.offers').replace('{count}', String(mine.offers))}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

// The one picked, else the one open now, else the newest.
function pickedProject(planet: Planet): MyProject | undefined {
  const mine = myProjects(planet.memory);
  const picked = mine.find((each) => each.repoName === planet.picked);
  return picked ?? findTracked(planet.memory, planet.api.program.read().id) ?? mine[0];
}

// The projects of an account come from Planet, so signed out there may be more than show here.
function SignedOutNote({ planet }: { planet: Planet }): ReactNode {
  if (readSession(planet.state) !== undefined) return null;
  return (
    <p className="planet-note planet-signed-out">
      <span>{planet.api.text.find('mineList.signedOut')}</span>
      <button
        type="button"
        className="planet-button is-small"
        onClick={() => {
          planet.state.askToSignIn(null);
        }}
      >
        {planet.api.text.find('account.signIn')}
      </button>
    </p>
  );
}

// Brings in what changed on another device each time My Projects opens. Signed out, there is nothing to ask for.
function useOwnProjects(planet: Planet) {
  const { server, state } = planet;
  const username = readSession(state)?.username;
  const { answer, tryAgain } = useAsked(planet, username ?? '', () =>
    bringOwnProjects({ server, planet: state }),
  );
  const isAsked = username !== undefined;
  return {
    isLoading: isAsked && answer === null,
    problem: isAsked && answer?.isOk === false ? answer.problem : null,
    tryAgain,
  };
}

type NoneProps = MineProps & { own: ReturnType<typeof useOwnProjects> };

function NoneYet({ planet, ask, own }: NoneProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  if (own.isLoading) return <LoadingCards label={planet.api.text.find('find.loading')} />;
  if (own.problem !== null) {
    return (
      <ExploreProblem
        planet={planet}
        problem={own.problem}
        failedTitle="find.failedTitle"
        tryAgain={own.tryAgain}
      />
    );
  }
  return (
    <EmptyState icon="folder" title={find('emptyTitle')} text={find('empty')}>
      <button
        type="button"
        className="planet-button is-primary"
        disabled={planet.isBusy}
        onClick={() => {
          ask({ kind: 'track' });
        }}
      >
        <Icon name="bookmark" />
        {find('track')}
      </button>
      <SignedOutNote planet={planet} />
    </EmptyState>
  );
}

// Long enough for a project's title.
const MOST_FIND_CHARS = 80;
// Up to this many are seen at a glance, so a search box would only be in the way.
const FEW_PROJECTS = 6;

function matches(mine: MyProject, typed: string): boolean {
  return mine.title.toLocaleLowerCase().includes(typed.trim().toLocaleLowerCase());
}

type FindBoxProps = { label: string; typed: string; setTyped: (typed: string) => void };

// Looks like Explore's search, but the list gets shorter with every letter.
function FindBox({ label, typed, setTyped }: FindBoxProps): ReactNode {
  return (
    <div role="search" className="planet-search">
      <Icon name="search" />
      <input
        type="search"
        value={typed}
        aria-label={label}
        placeholder={label}
        maxLength={MOST_FIND_CHARS}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </div>
  );
}

/** My Projects: the signed-in person's projects, found by title, and the picked one's Time travel beside them. */
export function MyProjects({ planet, ask }: MineProps): ReactNode {
  const [typed, setTyped] = useState('');
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  const own = useOwnProjects(planet);
  const picked = pickedProject(planet);
  const isTravel = picked !== undefined && picked.repoName === planet.picked;
  const { back, list, pick, goBack } = usePhoneScreens(planet, isTravel);
  if (picked === undefined) return <NoneYet planet={planet} ask={ask} own={own} />;
  const all = myProjects(planet.memory);
  const hasMany = all.length > FEW_PROJECTS;
  const shown = hasMany ? all.filter((mine) => matches(mine, typed)) : all;
  return (
    <div className={isTravel ? 'planet-mine is-travel' : 'planet-mine'}>
      <div ref={list} className="planet-mine-list">
        <SignedOutNote planet={planet} />
        {own.problem !== null && (
          <p className="planet-note">{planet.api.text.find('travel.failed')}</p>
        )}
        {hasMany && <FindBox label={find('search')} typed={typed} setTyped={setTyped} />}
        {shown.length === 0 && <p className="planet-quiet">{find('noneFound')}</p>}
        <ul className="planet-grid is-mine">
          {shown.map((mine) => (
            <MineCard
              // Sharing sends a new picture, so the card starts again with it.
              key={`${mine.repoName} ${String(mine.isShown)}`}
              planet={planet}
              mine={mine}
              isPicked={mine.repoName === picked.repoName}
              pick={pick}
            />
          ))}
        </ul>
      </div>
      {isTravel && <BackToList planet={planet} place={back} goBack={goBack} />}
      <TimeTravel key={picked.repoName} planet={planet} target={picked} ask={ask} />
    </div>
  );
}
