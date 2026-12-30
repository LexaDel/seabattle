import type { RatingPaginationItem } from './types';

export function getRatingPaginationItems(currentPage: number, totalPages: number): RatingPaginationItem[] {
  if (!Number.isFinite(totalPages) || totalPages <= 0) {
    return [];
  }

  if (totalPages === 1) {
    return [{ type: 'page', page: 1 }];
  }

  const current = Math.min(Math.max(Number.isFinite(currentPage) ? Math.trunc(currentPage) : 1, 1), totalPages);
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

  const items: RatingPaginationItem[] = [];

  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];

    if (previous !== undefined && page - previous > 1) {
      items.push({ type: 'ellipsis', key: `gap-${previous}-${page}` });
    }

    items.push({ type: 'page', page });
  });

  return items;
}
