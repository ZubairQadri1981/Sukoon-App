/**
 * Invite sharing: every share carries a new code, and older links keep working.
 *
 * Before, the Invites tab reused one standing code, and minting a new one revoked
 * every earlier code, so a link already sent to one friend died when the user
 * invited the next. Now each share or copied link takes a code nobody has been
 * given (lib/inviteShare.ts) and nothing is ever revoked.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeDb } from './helpers/fakeFirestore';

const ME = 'uid-me-0000000000000000000001';
const OTHER = 'uid-other-000000000000000002';
const fb = { db: null as any, uid: ME as string | null };

jest.mock('../lib/firebaseConfig', () => ({
  isFirebaseConfigured: () => true,
  authReady: async () => fb.uid,
  getFirestore: async () => fb.db,
  getAuth: async () => ({ currentUser: fb.uid ? { uid: fb.uid, isAnonymous: true } : null }),
}));

import { InviteShare, NEXT_MAX_AGE_MS } from '../lib/inviteShare';

/** Let the background "mint the next code" finish. */
const settle = () => InviteShare.prepare();

const invites = (docs: Map<string, Record<string, any>>) =>
  [...docs.entries()].filter(([p]) => p.startsWith('invites/')).map(([, d]) => d);

beforeEach(async () => {
  await AsyncStorage.clear();
  InviteShare._resetForTests();
  fb.uid = ME;
  jest.restoreAllMocks();
});

describe('a new code for every share', () => {
  it('never hands out the same code twice', async () => {
    const { db } = makeDb();
    fb.db = db;

    const codes: string[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push(await InviteShare.take());
      await settle();
    }

    expect(new Set(codes).size).toBe(6);
    codes.forEach((c) => expect(c).toMatch(/^[A-Z0-9]{6}$/));
  });

  it('keeps every earlier link alive: nothing is revoked', async () => {
    const { db, docs } = makeDb();
    fb.db = db;

    const first = await InviteShare.take();
    await settle();
    const second = await InviteShare.take();
    await settle();

    expect(docs.get(`invites/${first}`)).toMatchObject({ status: 'active', fromUid: ME });
    expect(docs.get(`invites/${second}`)).toMatchObject({ status: 'active', fromUid: ME });
    expect(invites(docs).every((d) => d.status === 'active')).toBe(true);
  });

  it('two taps at once still get two different codes', async () => {
    const { db } = makeDb();
    fb.db = db;

    const [a, b] = await Promise.all([InviteShare.take(), InviteShare.take()]);

    expect(a).not.toBe(b);
  });

  it('has the next code ready, so a share does not wait on the network', async () => {
    const { db, writes } = makeDb();
    fb.db = db;

    await InviteShare.prepare();
    const before = writes.length;
    const code = await InviteShare.take();

    expect(writes.slice(before).some((w) => w.path === `invites/${code}`)).toBe(false);
  });

  it('keeps at most one unused code: visiting the screen again mints nothing', async () => {
    const { db, docs } = makeDb();
    fb.db = db;

    await InviteShare.prepare();
    await InviteShare.prepare();
    await InviteShare.prepare();

    expect(invites(docs)).toHaveLength(1);
  });

  it('replaces an unused code older than a week instead of sharing it', async () => {
    const { db } = makeDb();
    fb.db = db;
    const t0 = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(t0);
    await InviteShare.prepare();
    const stale = JSON.parse((await AsyncStorage.getItem('sukoon_invite_next_v1'))!).code;

    now.mockReturnValue(t0 + NEXT_MAX_AGE_MS + 1);
    const code = await InviteShare.take();

    expect(code).not.toBe(stale);
  });

  it('never gives one account a code minted for another', async () => {
    const { db } = makeDb();
    fb.db = db;
    fb.uid = OTHER;
    await InviteShare.prepare();
    const theirs = JSON.parse((await AsyncStorage.getItem('sukoon_invite_next_v1'))!).code;

    fb.uid = ME;
    const mine = await InviteShare.take();

    expect(mine).not.toBe(theirs);
  });

  it('reports a failure instead of hanging, and the next try works', async () => {
    const { db } = makeDb();
    fb.db = db;
    fb.uid = null;
    await expect(InviteShare.take()).rejects.toMatchObject({ reason: 'UNAVAILABLE' });

    fb.uid = ME;
    await expect(InviteShare.take()).resolves.toMatch(/^[A-Z0-9]{6}$/);
  });
});
