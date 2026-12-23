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

// Browser names that only look like feature words.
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

// A comment is checked one word at a time, so "BroadcastChannel" in a sentence still passes.
function findFeatureWordInComment(comment: string): string | undefined {
  for (const name of comment.split(/[^A-Za-z0-9]+/)) {
    const featureWord = findFeatureWord(name);
    if (featureWord !== undefined) return featureWord;
  }
  return undefined;
}

const noFeatureWords: Rule.RuleModule = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    function report(featureWord: string | undefined, where: Rule.ReportDescriptorLocation): void {
      if (featureWord === undefined) return;
      context.report({
        ...where,
        message: `"${featureWord}" is a feature word. The base never uses one: feature code belongs in a plugin.`,
      });
    }

    function check(node: Rule.Node, name: string): void {
      report(findFeatureWord(name), { node });
    }

    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.loc) report(findFeatureWordInComment(comment.value), { loc: comment.loc });
        }
      },
      Identifier(node) {
        check(node, node.name);
      },
      Literal(node) {
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};

export default noFeatureWords;
