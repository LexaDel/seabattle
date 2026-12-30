export type HistoryPaginationItem = { type: 'page'; page: number } | { type: 'ellipsis'; key: string };

export function getPaginationItems(currentPage: number, totalPages: number): HistoryPaginationItem[] {
  if (totalPages <= 0) {
    return [];
  }

  if (totalPages === 1) {
    return [{ type: 'page', page: 1 }];
  }

  const current = Math.min(Math.max(currentPage, 1), totalPages);
  const pages = new Set<number>([1, totalPages, current - 1, current, current + 1]);

  if (current <= 2) {
    pages.add(2);
  }

  if (current >= totalPages - 1) {
    pages.add(totalPages - 1);
  }

  const sorted = Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .toSorted((a, b) => a - b);

  const items: HistoryPaginationItem[] = [];

  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];

    if (previous !== undefined && page - previous > 1) {
      items.push({ type: 'ellipsis', key: `gap-${previous}-${page}` });
    }

    items.push({ type: 'page', page });
  });

  return items;
}
