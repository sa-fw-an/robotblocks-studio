import type { MixedStack } from '../music/services';

/** Finds one of the Mixer's words by its key. */
export type FindWords = (key: string) => string;

function turtleName({ place }: MixedStack, find: FindWords): string {
  return find('turtle').replace('{number}', String(place + 1));
}

/** What the Mixer calls each stack, by its id: its Start's name, or "turtle 2" when it has none. Stacks with the same name get their turtle's too, so no two read alike. */
export function nameStacks(
  stacks: readonly MixedStack[],
  find: FindWords,
): ReadonlyMap<string, string> {
  return new Map(
    stacks.map((stack) => {
      if (stack.name === '') return [stack.stack, turtleName(stack, find)];
      const isShared = stacks.some((other) => other !== stack && other.name === stack.name);
      return [stack.stack, isShared ? `${stack.name} (${turtleName(stack, find)})` : stack.name];
    }),
  );
}
