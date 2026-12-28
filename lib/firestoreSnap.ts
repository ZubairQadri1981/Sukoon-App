/**
 * Whether a Firestore document snapshot holds a document.
 *
 * @react-native-firebase/firestore v22 turned `DocumentSnapshot.exists` from a
 * property into a method, `exists()`. Read as a property it is the function
 * itself, which is always truthy, so `if (!snap.exists)` never fires and every
 * missing document looks present. Our Firestore handles are typed `any`, so the
 * compiler could not catch it; it broke the profile create, invite codes and
 * accepting an invite for every new user.
 *
 * Every existence check goes through here (guarded by
 * __tests__/firestoreExists.test.ts). It accepts both shapes, so it stays right
 * for transaction snapshots, test fakes and any future SDK change.
 */
export function docExists(snap: unknown): boolean {
  if (snap == null) return false;
  const exists = (snap as { exists?: unknown }).exists;
  if (typeof exists === 'function') return Boolean((exists as () => unknown).call(snap));
  return Boolean(exists);
}
