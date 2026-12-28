/**
 * The Accept screen: what someone sees when they open an invite.
 */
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

import { InviteService, InviteError } from '../lib/inviteService';
import { profilePhoto } from '../lib/avatar';

beforeEach(() => {
  fb.uid = ME;
});

describe('opening an invite', () => {
  it('says "your own invite" before offering Accept', async () => {
    fb.db = makeDb({ 'invites/K7M2QX': { code: 'K7M2QX', fromUid: ME, status: 'active', usedByUid: null } }).db;
    await expect(InviteService.resolveInvite('K7M2QX')).rejects.toMatchObject({ reason: 'INVITE_SELF' });
    await expect(InviteService.resolveInvite('K7M2QX')).rejects.toBeInstanceOf(InviteError);
    fb.uid = OTHER;
    await expect(InviteService.resolveInvite('k7m2qx')).resolves.toEqual({ code: 'K7M2QX', fromUid: ME });
  });
});

describe('profile photos', () => {
  it('ignores the generated uid-initials avatar so the name initial shows', () => {
    expect(profilePhoto('https://api.dicebear.com/7.x/initials/png?seed=i9akn&backgroundType=gradientLinear')).toBeNull();
    expect(profilePhoto('')).toBeNull();
    expect(profilePhoto(null)).toBeNull();
    expect(profilePhoto('http://example.com/a.png')).toBeNull();
    expect(profilePhoto(' https://lh3.googleusercontent.com/a/photo.jpg ')).toBe('https://lh3.googleusercontent.com/a/photo.jpg');
  });
});
