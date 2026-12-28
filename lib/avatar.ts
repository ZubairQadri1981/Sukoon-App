/**
 * The profile photo to show for a Salah Buddy member, or null for none.
 *
 * Anonymous profiles are given a generated DiceBear "initials" image seeded
 * with the account uid, so it draws letters from the uid ("IA") rather than
 * from the person's name. A generated image is treated as no photo, and the
 * screen falls back to the first letter of the display name.
 */
const GENERATED_AVATAR_HOSTS = new Set(['api.dicebear.com']);

export function profilePhoto(url: string | null | undefined): string | null {
  const value = (url ?? '').trim();
  const host = /^https:\/\/([^/?#:]+)/i.exec(value)?.[1]?.toLowerCase();
  if (!host || GENERATED_AVATAR_HOSTS.has(host)) return null;
  return value;
}
