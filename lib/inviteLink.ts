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

/**
 * The invite code in a link, or null when the link is not an invite.
 *
 * Accepts every form an invite arrives in: `sukoon://invite/K7M2QX` (opened by
 * the hosted page), `sukoon://invite?code=K7M2QX` (older pages), and the hosted
 * page's own `…/invite/K7M2QX` or `…/invite/?code=K7M2QX`. Anything else (another
 * screen, the card image, a malformed code) is not an invite.
 */
export function inviteCodeFromUrl(url: string | null | undefined): string | null {
  const m = /(?:^|[/:])invite(?:\/([A-Z0-9]{6}))?\/?(?:\?([^#]*))?(?:#.*)?$/i.exec(String(url ?? '').trim());
  if (!m) return null;
  if (m[1]) return m[1].toUpperCase();
  const q = /(?:^|&)code=([A-Z0-9]{6})(?:&|$)/i.exec(m[2] ?? '');
  return q ? q[1].toUpperCase() : null;
}

/** The Accept screen's route for an invite link, or null when it is not one. */
export function invitePathFromUrl(url: string | null | undefined): string | null {
  const code = inviteCodeFromUrl(url);
  return code ? `/invite/${code}` : null;
}
