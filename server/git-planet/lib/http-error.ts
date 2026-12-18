import { fieldOf } from '../../json.ts';

/** The HTTP status a failed GitHub call threw with, like 404, or undefined for any other error. */
export function statusOf(error: unknown): number | undefined {
  const status = fieldOf(error, 'status');
  return typeof status === 'number' ? status : undefined;
}

/** An error with an HTTP status, like the ones GitHub's client throws. */
export function httpError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}
