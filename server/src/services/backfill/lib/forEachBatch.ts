export type BatchReader<T> = (cursor: string | null, limit: number) => Promise<T[]>;

export async function forEachBatch<T extends { id: string }>(
  readBatch: BatchReader<T>,
  batchSize: number,
  onBatch: (batch: T[]) => void,
): Promise<void> {
  let cursor: string | null = null;

  for (;;) {
    const batch = await readBatch(cursor, batchSize);

    if (batch.length === 0) {
      return;
    }

    onBatch(batch);
    cursor = batch[batch.length - 1].id;

    if (batch.length < batchSize) {
      return;
    }
  }
}
