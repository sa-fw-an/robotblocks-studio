// GitHub topics are lowercase letters, digits and hyphens, start with a letter or digit, and are 50 long at most.
const MAX_TOPIC_LENGTH = 50;

/** Turns tags into GitHub topics, like `Hip Hop!` into `hip-hop`, and drops the ones that can't be one. */
export function sanitizeTopics(topics: string[]): string[] {
  return topics
    .map((topic) =>
      topic
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/^-+|-+$/g, '')
        .substring(0, MAX_TOPIC_LENGTH),
    )
    .filter((topic) => /^[a-z0-9][a-z0-9-]*$/.test(topic));
}
