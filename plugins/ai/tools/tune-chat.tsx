import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { AskButton } from './ask-button';
import type { AiCheck } from './use-ai-check';
import { askTune } from '../ask-tune';
import type { TuneMessage } from '../ask-tune';
import { addTune } from '../tune-song';
import { ChatWindow, sendingStarters } from './chat-window';
import type { ChatWords } from './chat-window';
import { MadeCard } from './made-card';
import type { useChat } from './use-chat';
import { useTunePlayer } from './use-tune-player';

const STARTERS = ['happy', 'calm', 'parts'];

type TuneChatProps = {
  api: PluginApi;
  check: AiCheck;
  chat: ReturnType<typeof useChat<TuneMessage>>;
  sendToBuilder: (text: string) => void;
};

type TuneCardProps = {
  api: PluginApi;
  message: TuneMessage;
  player: ReturnType<typeof useTunePlayer>;
  onPut: (abc: string) => void;
  onProblem: (words: string) => void;
  onAskBuilder: () => void;
};

// Plays the tune before it is in the project; pressed again, it stops.
function PlayButton({
  api,
  abc,
  player,
  onProblem,
}: Pick<TuneCardProps, 'api' | 'player' | 'onProblem'> & { abc: string }) {
  if (!player.canPlay) return null;
  const isPlaying = player.playing === abc;
  return (
    <button
      type="button"
      className="ai-quiet"
      aria-pressed={isPlaying}
      onClick={() => {
        const problem = player.toggle(abc);
        if (problem !== undefined) onProblem(problem);
      }}
    >
      <Icon name={isPlaying ? 'stop' : 'play'} />
      {api.text.find(isPlaying ? 'tune.stop' : 'tune.play')}
    </button>
  );
}

// A tune is always added beside the blocks, as new Start stacks, so it never asks where.
function TuneCard(props: TuneCardProps): ReactNode {
  const { api, message, player, onPut, onProblem } = props;
  const { abc } = message;
  if (message.needsBuilder === true)
    return <AskButton words={api.text.find('builder.letIt')} onAsk={props.onAskBuilder} />;
  if (abc === undefined) return null;
  return (
    <MadeCard
      api={api}
      text={abc}
      textLabel={api.text.find('tune.abc')}
      showWords={api.text.find('tune.showAbc')}
      isPut={message.isPut === true}
      asksWhere={() => false}
      more={<PlayButton api={api} abc={abc} player={player} onProblem={onProblem} />}
      onPut={() => {
        onPut(abc);
      }}
    />
  );
}

function tuneWords(api: PluginApi): ChatWords {
  return {
    log: api.text.find('tune.log'),
    input: api.text.find('tune.wish'),
    example: api.text.find('tune.example'),
  };
}

/** Ask's Tune maker: a chat that makes a tune in ABC notation from each wish, like "slower", to add as blocks. */
export function TuneChat({ api, check, chat, sendToBuilder }: TuneChatProps): ReactNode {
  // What adding a tune said, until the next message is sent.
  const [said, setSaid] = useState<string>();
  const player = useTunePlayer(api);
  const send = (text: string) => {
    setSaid(undefined);
    chat.send({ role: 'learner', text }, (sent, stop) => askTune(api, sent, stop));
  };
  const addToProject = (message: TuneMessage, abc: string) => {
    const added = addTune(api, abc);
    setSaid(added.words);
    if (added.isAdded) chat.changeMessage(message, { ...message, isPut: true });
  };
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={chat}
      words={tuneWords(api)}
      speakers={{ learner: api.text.find('chat.you'), ai: api.text.find('chat.ai') }}
      said={said}
      starters={sendingStarters(api, 'tune', STARTERS, send)}
      renderMade={(message) => (
        <TuneCard
          api={api}
          message={message}
          player={player}
          onProblem={setSaid}
          onAskBuilder={() => {
            sendToBuilder(chat.wordsBefore(message));
          }}
          onPut={(abc) => {
            addToProject(message, abc);
          }}
        />
      )}
      onSend={send}
    />
  );
}
