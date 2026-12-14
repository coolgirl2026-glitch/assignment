import { ChevronLeft, ChevronRight } from 'lucide-react';

/** 1 … 4 5 [6] 7 8 … 20 */
function pageNumbers(current, total) {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const result = [];
  sorted.forEach((page, i) => {
    if (i > 0 && page - sorted[i - 1] > 1) result.push(`gap-${page}`);
    result.push(page);
  });
  return result;
}

export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  const base = 'grid size-10 place-items-center rounded-xl text-sm font-medium transition-colors';
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1.5">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page"
        className={`${base} border border-line bg-white text-ink hover:bg-surface disabled:opacity-40 disabled:hover:bg-white`}>
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
      {pageNumbers(page, totalPages).map((p) =>
        typeof p === 'string' ? (
          <span key={p} className="px-1 text-subtle" aria-hidden="true">…</span>
        ) : (
          <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}
            className={`${base} ${p === page ? 'bg-ink text-white' : 'text-ink hover:bg-surface'}`}>
            {p}
          </button>
        )
      )}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Next page"
        className={`${base} border border-line bg-white text-ink hover:bg-surface disabled:opacity-40 disabled:hover:bg-white`}>
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
