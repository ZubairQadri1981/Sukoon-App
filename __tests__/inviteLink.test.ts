/**
 * The invite link: what is shared, and how the app opens it.
 *
 * The link is the hosted invite page (public/invite/), whose Open Graph tags give
 * it a card in chats. The page opens `sukoon://invite/CODE`; expo-router routes
 * that to the Accept screen through app/+native-intent.tsx, exactly once.
 */
import { inviteWebUrl, INVITE_CARD_IMAGE, inviteCodeFromUrl } from '../lib/inviteLink';
import { BranchService } from '../lib/branchService';
import { redirectSystemPath } from '../app/+native-intent';

describe('the invite link', () => {
  it('puts the code in the path of the hosted invite page', () => {
    expect(inviteWebUrl('k7m2qx')).toBe('https://sukoon-b36b4.web.app/invite/K7M2QX');
    expect(INVITE_CARD_IMAGE).toBe('https://sukoon-b36b4.web.app/invite/card.jpg');
  });

  it('is what the share uses when Branch is off (as in every store build)', async () => {
    await expect(BranchService.createInviteLink({ code: 'K7M2QX', inviterDisplayName: 'A', inviterPhotoURL: '' }))
      .resolves.toBe('https://sukoon-b36b4.web.app/invite/K7M2QX');
  });

  it('reads the code from every form an invite link arrives in', () => {
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite/K7M2QX')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite/K7M2QX/')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite/?code=k7m2qx')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite?code=K7M2QX&nf=1')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('sukoon://invite/k7m2qx')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('sukoon://invite?code=K7M2QX')).toBe('K7M2QX');
    expect(inviteCodeFromUrl('/invite/K7M2QX')).toBe('K7M2QX');
  });

  it('does not mistake other links for an invite', () => {
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite/card.jpg')).toBeNull();
    expect(inviteCodeFromUrl('https://sukoon-b36b4.web.app/invite/')).toBeNull();
    expect(inviteCodeFromUrl('sukoon://invite/K7M2QXX')).toBeNull();
    expect(inviteCodeFromUrl('sukoon:///tools/salah-invites')).toBeNull();
    expect(inviteCodeFromUrl('sukoon:///quran/2?startAyah=255&code=K7M2QX')).toBeNull();
    expect(inviteCodeFromUrl('')).toBeNull();
    expect(inviteCodeFromUrl(null)).toBeNull();
  });
});

describe('opening an invite link in the app', () => {
  it('routes both link forms straight to one Accept screen', () => {
    expect(redirectSystemPath({ path: 'sukoon://invite/K7M2QX', initial: true })).toBe('/invite/K7M2QX');
    expect(redirectSystemPath({ path: 'sukoon://invite?code=k7m2qx', initial: false })).toBe('/invite/K7M2QX');
  });

  it('leaves every other link alone', () => {
    for (const path of ['sukoon:///quran/2?startAyah=255', 'sukoon:///tools/prayer', 'sukoon://']) {
      expect(redirectSystemPath({ path, initial: false })).toBe(path);
    }
  });

  it('no longer pushes plain links itself (expo-router routes them; doing both opened two screens)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../lib/branchService.ts'), 'utf8');
    expect(src).not.toMatch(/Linking\.(addEventListener|getInitialURL)/);
  });
});
