/**
 * An in-memory Firestore with @react-native-firebase/firestore v22+'s shapes, for
 * driving the Salah Buddy services in unit tests.
 *
 * Like production, an update to a document that does not exist is refused (the
 * rules see a create without the required fields).
 */

/** A DocumentSnapshot as @react-native-firebase/firestore v22+ returns it. */
export class Snap {
  constructor(readonly ref: any, private readonly _data: Record<string, any> | undefined) {}
  get id(): string { return this.ref.id; }
  exists(): boolean { return this._data !== undefined; }
  data(): Record<string, any> | undefined { return this._data; }
  get(field: string): unknown { return this._data?.[field]; }
}

export type Write = { op: string; path: string; data: Record<string, any>; merge?: boolean };

/**
 * An in-memory Firestore with the SDK's shape. Like production, an update to a
 * document that does not exist is refused (the rules see a create without the
 * required fields).
 */
export function makeDb(seed: Record<string, Record<string, any>> = {}) {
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
