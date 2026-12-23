import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { makeTurns } from './turns.ts';

/** How hard scrypt works: `cost` and `blockSize` set the memory, `parallelization` how often it goes over it. */
type HashCost = { cost: number; blockSize: number; parallelization: number };

// One of the settings OWASP recommends: 32 MB of memory for each password.
const COST_NOW: HashCost = { cost: 2 ** 15, blockSize: 8, parallelization: 3 };
const HASH_BYTES = 64;
const SALT_BYTES = 16;
// scrypt needs 128 bytes for each of cost x blockSize, and Node refuses to use more than `maxmem`.
const MOST_MEMORY = 64 * 1024 * 1024;
// One at a time, so a flood of sign-ins takes 32 MB and one processor at most. Past the line, 503 `busy`.
const takeTurn = makeTurns(1, 60);

// The same letters typed on two devices can have different codes inside; NFKC makes them one.
function runScrypt(password: string, salt: Buffer, settings: HashCost): Promise<Buffer> {
  return takeTurn(
    () =>
      new Promise((resolve, reject) => {
        const options = { ...settings, maxmem: MOST_MEMORY };
        scrypt(password.normalize('NFKC'), salt, HASH_BYTES, options, (error, hash) => {
          if (error === null) resolve(hash);
          else reject(error);
        });
      }),
  );
}

function toStored(settings: HashCost, salt: Buffer, hash: Buffer): string {
  const numbers = [settings.cost, settings.blockSize, settings.parallelization];
  return ['scrypt', ...numbers, salt.toString('base64'), hash.toString('base64')].join('$');
}

/** The text to keep for a password: how it was hashed, its own random salt, and the hash. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  return toStored(COST_NOW, salt, await runScrypt(password, salt, COST_NOW));
}

/** Fits no password, and takes as long to check as a real one. For a name nobody has. */
export const NO_PASSWORD = toStored(COST_NOW, Buffer.alloc(SALT_BYTES), Buffer.alloc(HASH_BYTES));

/** Whether `password` is the one a stored text was made from. */
export async function isRightPassword(password: string, stored: string): Promise<boolean> {
  const [, cost, blockSize, parallelization, salt = '', hash = ''] = stored.split('$');
  const settings = {
    cost: Number(cost),
    blockSize: Number(blockSize),
    parallelization: Number(parallelization),
  };
  const found = await runScrypt(password, Buffer.from(salt, 'base64'), settings);
  return timingSafeEqual(found, Buffer.from(hash, 'base64'));
}
