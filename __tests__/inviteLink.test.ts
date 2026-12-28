/**
 * The invite link: what is shared, and how the app opens it.
 *
 * The link is the hosted invite page (public/invite/), whose Open Graph tags give
 * it a card in chats.
 */
import { inviteWebUrl, INVITE_CARD_IMAGE } from '../lib/inviteLink';
import { BranchService } from '../lib/branchService';

describe('the invite link', () => {
  it('puts the code in the path of the hosted invite page', () => {
    expect(inviteWebUrl('k7m2qx')).toBe('https://sukoon-b36b4.web.app/invite/K7M2QX');
    expect(INVITE_CARD_IMAGE).toBe('https://sukoon-b36b4.web.app/invite/card.jpg');
  });

  it('is what the share uses when Branch is off (as in every store build)', async () => {
    await expect(BranchService.createInviteLink({ code: 'K7M2QX', inviterDisplayName: 'A', inviterPhotoURL: '' }))
      .resolves.toBe('https://sukoon-b36b4.web.app/invite/K7M2QX');
  });
});
