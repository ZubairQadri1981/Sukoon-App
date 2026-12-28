/**
 * The public address of a Salah Buddy invite.
 *
 * An invite link opens public/invite/ on Firebase Hosting. That page opens the
 * app at the Accept screen (or Google Play when Sukoon is not installed), and its
 * Open Graph tags are what make WhatsApp, Telegram and other chats draw a card for
 * the link instead of a bare URL.
 *
 * The code goes in the path (`/invite/K7M2QX`), not a query string: it reads
 * cleanly in a chat and is served without a redirect. Links in the older
 * `?code=` form, sent by earlier versions, keep working.
 */

export const INVITE_WEB_BASE = 'https://sukoon-b36b4.web.app/invite';

/** The card chats show for every invite link (public/invite/card.jpg, 1200 × 630). */
export const INVITE_CARD_IMAGE = `${INVITE_WEB_BASE}/card.jpg`;

export function inviteWebUrl(code: string): string {
  return `${INVITE_WEB_BASE}/${encodeURIComponent(code.trim().toUpperCase())}`;
}
