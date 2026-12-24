import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';
import { bringOwnProjects, readSession } from '../own-projects';
import { findTracked, isWaiting, myProjects } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { EmptyState } from './empty-state';
import type { Dialog } from './planet-dialogs';
import { NoBlocks, ProjectBlocks } from './project-blocks';
import { ProjectPicture } from './project-picture';
import { TimeTravel } from './time-travel';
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

// The picture is the one Planet keeps, sent when the project was tracked or shared.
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
          src={picture}
          alt={find('card.pictureAlt').replace('{title}', () => mine.title)}
        >
          {isWaiting(mine) ? (
            <NoBlocks />
          ) : (
            <ProjectBlocks parts={planet.parts} repoName={mine.repoName} />
          )}
        </ProjectPicture>
        <span className="planet-card-body">
          <strong className="planet-card-title">{mine.title}</strong>
          <span className="planet-card-meta">{statusOf(planet, mine)}</span>
          {isOpenHere && <span className="planet-badge">{find('mineList.openHere')}</span>}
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

// Brings in what changed on another device each time My projects opens.
function useOwnProjects({ server, state }: Planet): void {
  useEffect(() => {
    if (readSession(state) !== undefined) void bringOwnProjects({ server, planet: state });
  }, [server, state]);
}

function NoneYet({ planet, ask }: MineProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  return (
    <EmptyState icon="folder" title={find('emptyTitle')} text={find('empty')}>
      <button
        type="button"
        className="planet-button is-primary"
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

// On a phone the picked project's Time travel is a screen of its own, and the focus moves with it, which also scrolls
// there. On a wide window the way back is hidden, so it takes no focus and nothing moves.
function usePhoneScreens(isTravel: boolean) {
  const back = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isTravel) back.current?.focus();
    else card.current?.focus();
  }, [isTravel]);
  return { back, card };
}

function BackToList({
  planet,
  place,
}: {
  planet: Planet;
  place: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={place}
      type="button"
      className="planet-button planet-back-to-list"
      onClick={() => {
        planet.state.show('mine');
      }}
    >
      <Icon name="previous" />
      {planet.api.text.find('screens.mine')}
    </button>
  );
}

/** My projects: the signed-in person's projects, found by title, and the picked one's Time travel beside them. */
export function MyProjects({ planet, ask }: MineProps): ReactNode {
  const [typed, setTyped] = useState('');
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  useOwnProjects(planet);
  const picked = pickedProject(planet);
  const isTravel = picked !== undefined && picked.repoName === planet.picked;
  const { back, card } = usePhoneScreens(isTravel);
  if (picked === undefined) return <NoneYet planet={planet} ask={ask} />;
  const all = myProjects(planet.memory);
  const hasMany = all.length > FEW_PROJECTS;
  const shown = hasMany ? all.filter((mine) => matches(mine, typed)) : all;
  return (
    <div className={isTravel ? 'planet-mine is-travel' : 'planet-mine'}>
      <div className="planet-mine-list">
        <SignedOutNote planet={planet} />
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
              pick={(pressed) => {
                card.current = pressed;
              }}
            />
          ))}
        </ul>
      </div>
      {isTravel && <BackToList planet={planet} place={back} />}
      <TimeTravel key={picked.repoName} planet={planet} target={picked} ask={ask} />
    </div>
  );
}
