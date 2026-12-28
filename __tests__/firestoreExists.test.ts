/**
 * Existence checks on Firestore snapshots.
 *
 * @react-native-firebase/firestore v22 made `DocumentSnapshot.exists` a method.
 * Code that still read it as a property saw a function, always truthy, so every
 * missing document looked present. For a new user that meant:
 *   - the profile was never created: ensureProfile() took the "already exists"
 *     path and sent a partial update, which the rules refuse (PERMISSION_DENIED,
 *     and the Friends tab's "couldn't load your friends" banner);
 *   - no invite code could be minted: every free code looked taken;
 *   - accepting an invite updated a friendship that did not exist instead of
 *     creating it, so no pair, and no streak, could ever start.
 *
 * The fake below has the SDK's real shape (exists() is a method), so these
 * tests fail on the old code.
 */
import * as fs from 'fs';
import * as path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { docExists } from '../lib/firestoreSnap';

const ME = 'uid-me-0000000000000000000001';
const INVITER = 'uid-inviter-00000000000000001';

const fb = {
  db: null as any,
};

jest.mock('../lib/firebaseConfig', () => ({
  isFirebaseConfigured: () => true,
  authReady: async () => ME,
  getFirestore: async () => fb.db,
  getAuth: async () => ({ currentUser: { uid: ME, isAnonymous: true } }),
}));

// Imported after the mock is registered.
import { UserProfileService } from '../lib/userProfileService';
import { InviteService } from '../lib/inviteService';

/** A DocumentSnapshot as @react-native-firebase/firestore v22+ returns it. */
class Snap {
  constructor(readonly ref: any, private readonly _data: Record<string, any> | undefined) {}
  get id(): string { return this.ref.id; }
  exists(): boolean { return this._data !== undefined; }
  data(): Record<string, any> | undefined { return this._data; }
  get(field: string): unknown { return this._data?.[field]; }
}

type Write = { op: string; path: string; data: Record<string, any>; merge?: boolean };

/**
 * An in-memory Firestore with the SDK's shape. Like production, an update to a
 * document that does not exist is refused (the rules see a create without the
 * required fields).
 */
function makeDb(seed: Record<string, Record<string, any>> = {}) {
  const docs = new Map<string, Record<string, any>>(Object.entries(seed));
  const writes: Write[] = [];
  const denied = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'firestore/permission-denied' });

  const docRef = (p: string): any => ({
    path: p,
    id: p.split('/').pop(),
    get: async () => new Snap(docRef(p), docs.get(p)),
    set: async (data: Record<string, any>, opts?: { merge?: boolean }) => {
      writes.push({ op: 'set', path: p, data, merge: !!opts?.merge });
      docs.set(p, opts?.merge ? { ...(docs.get(p) ?? {}), ...data } : data);
    },
    update: async (data: Record<string, any>) => {
      writes.push({ op: 'update', path: p, data });
      if (!docs.has(p)) throw denied();
      docs.set(p, { ...docs.get(p), ...data });
    },
    collection: (name: string) => coll(`${p}/${name}`),
  });
  const query = (): any => ({ where: () => query(), orderBy: () => query(), get: async () => ({ empty: true, docs: [] }) });
  const coll = (p: string): any => ({ doc: (id: string) => docRef(`${p}/${id}`), where: () => query() });

  const db = {
    collection: (name: string) => coll(name),
    batch: () => ({ update: () => {}, commit: async () => {} }),
    runTransaction: async (fn: (tx: any) => Promise<any>) => {
      const staged: Write[] = [];
      const tx = {
        get: (ref: any) => ref.get(),
        set: (ref: any, data: Record<string, any>) => { staged.push({ op: 'tx.set', path: ref.path, data }); },
        update: (ref: any, data: Record<string, any>) => {
          if (!docs.has(ref.path)) throw denied();
          staged.push({ op: 'tx.update', path: ref.path, data });
        },
      };
      const out = await fn(tx);
      for (const w of staged) {
        writes.push(w);
        docs.set(w.path, w.op === 'tx.set' ? w.data : { ...docs.get(w.path), ...w.data });
      }
      return out;
    },
  };
  return { db, docs, writes };
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('docExists', () => {
  it('calls the SDK method (v22+), which is the shape the app runs against', () => {
    expect(docExists(new Snap({ id: 'a' }, { x: 1 }))).toBe(true);
    expect(docExists(new Snap({ id: 'a' }, undefined))).toBe(false);
  });

  it('still reads the older boolean property', () => {
    expect(docExists({ exists: true })).toBe(true);
    expect(docExists({ exists: false })).toBe(false);
  });

  it('treats no snapshot as no document', () => {
    expect(docExists(null)).toBe(false);
    expect(docExists(undefined)).toBe(false);
    expect(docExists({})).toBe(false);
  });
});

describe('ensureProfile', () => {
  it('creates a new user\'s profile with exactly the fields the rules allow', async () => {
    const { db, docs, writes } = makeDb();
    fb.db = db;

    const profile = await UserProfileService.ensureProfile();

    expect(profile?.uid).toBe(ME);
    const profileWrites = writes.filter(w => w.path === `users/${ME}`);
    expect(profileWrites).toHaveLength(1);
    expect(profileWrites[0].op).toBe('set');
    // The users/{uid} rule: hasOnly these keys, createdAt a number on create.
    expect(Object.keys(profileWrites[0].data).sort()).toEqual(['createdAt', 'displayName', 'inviteCode', 'photoURL', 'timezone']);
    expect(typeof profileWrites[0].data.createdAt).toBe('number');
    expect(profileWrites[0].data.inviteCode).toBeNull();
    expect(docs.get(`users/${ME}`)?.displayName).toBe('Sukoon User');
  });

  it('writes nothing when the stored profile is already current', async () => {
    const { db, writes } = makeDb();
    fb.db = db;
    await UserProfileService.ensureProfile();
    writes.length = 0;

    await UserProfileService.ensureProfile();

    expect(writes).toEqual([]);
  });

  it('readPublicProfile returns null for a user with no profile', async () => {
    fb.db = makeDb().db;
    await expect(UserProfileService.readPublicProfile('nobody')).resolves.toBeNull();
  });
});

describe('invites', () => {
  it('mints a code and mirrors it onto the profile', async () => {
    const { db, docs } = makeDb();
    fb.db = db;
    await UserProfileService.ensureProfile();

    const code = await InviteService.createInvite();

    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    expect(docs.get(`invites/${code}`)).toMatchObject({ code, fromUid: ME, status: 'active' });
    expect(docs.get(`users/${ME}`)?.inviteCode).toBe(code);
  });

  it('refuses a code that does not exist', async () => {
    fb.db = makeDb().db;
    await expect(InviteService.resolveInvite('ABC234')).rejects.toMatchObject({ reason: 'INVITE_NOT_FOUND' });
  });

  it('accepting creates the friendship (a create, not an update of a missing pair)', async () => {
    const now = Date.now();
    const { db, docs, writes } = makeDb({
      'invites/ABC234': { code: 'ABC234', fromUid: INVITER, status: 'active', createdAt: now, expiresAt: now + 86_400_000, usedByUid: null },
    });
    fb.db = db;

    const res = await InviteService.acceptInvite('abc234');

    expect(res.alreadyFriends).toBe(false);
    const pair = writes.find(w => w.path.startsWith('friendships/'));
    expect(pair?.op).toBe('tx.set');
    expect(docs.get(pair!.path)).toMatchObject({ status: 'active', currentStreak: 0, viaInvite: 'ABC234' });

    // A second accept is a no-op, not a reset.
    await expect(InviteService.acceptInvite('ABC234')).resolves.toMatchObject({ alreadyFriends: true });
  });
});

describe('no property-style exists checks', () => {
  const ROOTS = ['lib', 'app', 'components', 'contexts', 'hooks', 'services', 'utils', 'widgets'];
  // expo-file-system's getInfoAsync() result: there `exists` really is a boolean.
  const ALLOWED_RECEIVERS = new Set(['info']);

  function files(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) return e.name === 'node_modules' ? [] : files(p);
      return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
    });
  }

  it('every snapshot goes through docExists()', () => {
    const root = path.join(__dirname, '..');
    const offenders: string[] = [];
    for (const r of ROOTS) {
      for (const f of files(path.join(root, r))) {
        if (f.endsWith(path.join('lib', 'firestoreSnap.ts'))) continue;
        fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
          const code = line.replace(/\/\/.*$/, '');
          if (/^\s*\*/.test(code)) return; // block-comment line
          for (const m of code.matchAll(/\b([A-Za-z_$][\w$]*)\.exists\b(?!\s*\()/g)) {
            if (!ALLOWED_RECEIVERS.has(m[1])) offenders.push(`${path.relative(root, f)}:${i + 1}: ${line.trim()}`);
          }
        });
      }
    }
    expect(offenders).toEqual([]);
  });
});
