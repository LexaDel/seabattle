type Listener = () => void;

const counts = new Map<string, number>();
const listeners = new Set<Listener>();
let snapshot: readonly string[] = Object.freeze([]);

function rebuildSnapshot(): void {
  const next = Array.from(counts.keys()).toSorted();
  const prev = snapshot;
  if (next.length === prev.length && next.every((id, index) => id === prev[index])) {
    return;
  }

  snapshot = next;
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

function register(id: string): () => void {
  counts.set(id, (counts.get(id) ?? 0) + 1);
  rebuildSnapshot();

  return () => {
    const current = counts.get(id);
    if (current === undefined || current <= 1) {
      counts.delete(id);
    } else {
      counts.set(id, current - 1);
    }
    rebuildSnapshot();
  };
}

export const openModalRegistry = {
  register,
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): readonly string[] {
    return snapshot;
  },
};
