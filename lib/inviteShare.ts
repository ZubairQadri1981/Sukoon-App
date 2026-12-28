/**
 * A new invite code for every share.
 *
 * Each "Share invite" or "Copy invite link" hands out a code nobody has been given
 * before, so every friend gets their own link. Earlier codes are never revoked: a
 * link sent yesterday still works today (InviteService.createInvite).
 *
 * So the share sheet opens at once, the next code is minted ahead of time and kept
 * until it is used. There is at most one such unused code per account, it belongs
 * to the account that minted it, and after a week it is replaced rather than
 * handed out.
 *
 * Every operation runs one at a time, so two quick taps can never be given the
 * same code.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { authReady } from './firebaseConfig';
import { InviteError, InviteService, INVITE_CODE_RE } from './inviteService';

const NEXT_KEY = 'sukoon_invite_next_v1';

/** An unused code older than this is replaced, not shared. */
export const NEXT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Minting waits on the network; past this the share reports an error instead of hanging. */
export const MINT_TIMEOUT_MS = 15_000;

interface NextCode {
  code: string;
  uid: string;
  mintedAt: number;
}

let queue: Promise<unknown> = Promise.resolve();

/** Run `fn` after every earlier operation has finished. */
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new InviteError('UNAVAILABLE', 'Creating the invite took too long.')), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

async function readNext(uid: string, now: number): Promise<NextCode | null> {
  try {
    const raw = await AsyncStorage.getItem(NEXT_KEY);
    if (!raw) return null;
    const n = JSON.parse(raw) as Partial<NextCode>;
    if (n?.uid !== uid || typeof n.code !== 'string' || !INVITE_CODE_RE.test(n.code)) return null;
    const age = now - Number(n.mintedAt);
    if (!(age >= 0 && age < NEXT_MAX_AGE_MS)) return null;
    return { code: n.code, uid, mintedAt: Number(n.mintedAt) };
  } catch {
    return null;
  }
}

/** The waiting code, minting one if there is none. Callers hold the queue. */
async function ensureNext(): Promise<NextCode> {
  const uid = await authReady();
  if (!uid) throw new InviteError('UNAVAILABLE');
  const waiting = await readNext(uid, Date.now());
  if (waiting) return waiting;

  const code = await timeout(InviteService.createInvite(), MINT_TIMEOUT_MS);
  const next: NextCode = { code, uid, mintedAt: Date.now() };
  await AsyncStorage.setItem(NEXT_KEY, JSON.stringify(next));
  return next;
}

export const InviteShare = {
  /**
   * Make sure an unused code is waiting, so the next share is instant. Safe to
   * call on every visit: it mints only when nothing usable is stored.
   */
  prepare(): Promise<void> {
    return serial(async () => { await ensureNext(); });
  },

  /**
   * Hand out a code for one share. It is removed before it is returned, so it is
   * never handed out again, even if the share itself fails. The following code is
   * then minted in the background.
   */
  async take(): Promise<string> {
    const code = await serial(async () => {
      const next = await ensureNext();
      await AsyncStorage.removeItem(NEXT_KEY);
      return next.code;
    });
    InviteShare.prepare().catch(() => {});
    return code;
  },

  /** Tests only: forget the operation queue between cases. */
  _resetForTests(): void {
    queue = Promise.resolve();
  },
};

export default InviteShare;
