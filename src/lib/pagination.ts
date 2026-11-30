export interface PaginationWindow {
  currentPage: number;
  totalPages: number;
  prevUrl: string | null;
  nextUrl: string | null;
  pages: Array<{ number: number; url: string; current: boolean } | { ellipsis: true }>;
}

/**
 * Generates clean, SEO-friendly pagination URLs where page 1 maps to the canonical base path
 * (e.g. `/novels/`) and subsequent pages map to `<basePath>page/<n>/` (or custom pattern).
 */
export function buildPaginationUrls(
  currentPage: number,
  totalPages: number,
  pageUrlBuilder: (page: number) => string,
): PaginationWindow {
  const prevUrl = currentPage > 1 ? pageUrlBuilder(currentPage - 1) : null;
  const nextUrl = currentPage < totalPages ? pageUrlBuilder(currentPage + 1) : null;

  const pageNumbers = new Set<number>([1, totalPages, currentPage]);
  for (let offset = -2; offset <= 2; offset++) {
    const p = currentPage + offset;
    if (p > 1 && p < totalPages) {
      pageNumbers.add(p);
    }
  }

  const sorted = Array.from(pageNumbers).sort((a, b) => a - b);
  const pages: PaginationWindow['pages'] = [];

  for (let i = 0; i < sorted.length; i++) {
    const num = sorted[i]!;
    if (i > 0 && num - sorted[i - 1]! > 1) {
      pages.push({ ellipsis: true });
    }
    pages.push({
      number: num,
      url: pageUrlBuilder(num),
      current: num === currentPage,
    });
  }

  return {
    currentPage,
    totalPages,
    prevUrl,
    nextUrl,
    pages,
  };
}

export function paginateArray<T>(
  items: T[],
  pageSize: number,
  pageNumber: number,
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
} {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, pageNumber), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    currentPage,
    totalPages,
    totalItems,
  };
}
