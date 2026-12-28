// Minimal in-process async mutex per string key; different keys execute concurrently.
export class KeyedMutex {
  private readonly chains = new Map<string, Promise<void>>();

  async runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.chains.set(key, current);

    await previous.catch(() => {});

    try {
      return await task();
    } finally {
      release();
      if (this.chains.get(key) === current) {
        this.chains.delete(key);
      }
    }
  }

  size(): number {
    return this.chains.size;
  }
}
