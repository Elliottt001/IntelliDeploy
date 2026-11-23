export type ScopedRevision = {ownerKey: string; sessionGeneration: number; contentRevision: number};

// API DTOs are JSON values. Compare keys rather than relying on wire key order.
export function sameContent(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
  if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length) return false;
  const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && sameContent(a[key], b[key]));
}

export function retainRows<T>(previous: T[], incoming: T[], key: (item: T) => string): T[] {
  const byId = new Map(previous.map(row => [key(row), row]));
  const rows = incoming.map(row => {
    const old = byId.get(key(row));
    return old !== undefined && sameContent(old, row) ? old : row;
  });
  return rows.length === previous.length && rows.every((row, index) => row === previous[index]) ? previous : rows;
}

export function createScopedContentStore<T>() {
  let generation = 0;
  let entry: {value: T; revision: ScopedRevision} | undefined;
  function read(ownerKey: string, sessionGeneration: number) {
    return entry?.revision.ownerKey === ownerKey && entry.revision.sessionGeneration === sessionGeneration ? entry : undefined;
  }
  return {
    read,
    merge(ownerKey: string, sessionGeneration: number, value: T) {
      if (sessionGeneration !== generation) return undefined;
      const previous = read(ownerKey, sessionGeneration);
      if (previous && sameContent(previous.value, value)) return previous;
      entry = {value, revision: {ownerKey, sessionGeneration, contentRevision: (previous?.revision.contentRevision ?? 0) + 1}};
      return entry;
    },
    clearScope() { entry = undefined; return ++generation; },
  };
}
