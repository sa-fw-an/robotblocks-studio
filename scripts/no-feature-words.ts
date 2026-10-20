import type { Rule } from 'eslint';

const FEATURE_WORDS = [
  'note',
  'notes',
  'pitch',
  'pitches',
  'tempo',
  'tempos',
  'beat',
  'beats',
  'turtle',
  'turtles',
  'drum',
  'drums',
  'instrument',
  'instruments',
  'music',
  'broadcast',
];

// Browser names that only look like feature words (13 §5).
const ALLOWED_NAMES = ['BroadcastChannel'];

// "noteLength" and "NOTE_LENGTH" both become ["note", "length"].
function splitIntoWords(name: string): string[] {
  const spacedName = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return spacedName.toLowerCase().split(/[^a-z0-9]+/);
}

function findFeatureWord(name: string): string | undefined {
  if (ALLOWED_NAMES.includes(name)) return undefined;
  return splitIntoWords(name).find((word) => FEATURE_WORDS.includes(word));
}

const noFeatureWords: Rule.RuleModule = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    function check(node: Rule.Node, name: string): void {
      const featureWord = findFeatureWord(name);
      if (featureWord === undefined) return;
      context.report({
        node,
        message: `"${featureWord}" is a feature word. The base never uses one: feature code belongs in a plugin (13 §5).`,
      });
    }

    return {
      Identifier(node) {
        check(node, node.name);
      },
      Literal(node) {
        if (typeof node.value === 'string') check(node, node.value);
      },
    };
  },
};

export default noFeatureWords;
