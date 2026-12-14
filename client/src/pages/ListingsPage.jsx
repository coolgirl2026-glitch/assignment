import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import FilterPanel from '../components/pg/FilterPanel';
import PgCard, { PgCardSkeleton } from '../components/pg/PgCard';
import Pagination from '../components/common/Pagination';
import { EmptyState, ErrorState } from '../components/common/StateViews';
import useApi from '../hooks/useApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { fetchPgs } from '../services/pgService';
import { getStatus } from '../services/api';
import { facilityLabel, PAGE_SIZE, sharingLabel, SORT_OPTIONS } from '../utils/constants';
import { formatRupees } from '../utils/format';
import {
  apiParamsFromFilters, countActiveFilters, EMPTY_FILTERS, filtersFromSearchParams, searchParamsFromFilters,
} from '../utils/filters';

export default function ListingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const resultsTopRef = useRef(null);

  // The URL is the single source of truth for filters.
  const queryKey = searchParams.toString();
  const filters = useMemo(() => filtersFromSearchParams(searchParams), [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeCount = countActiveFilters(filters);

  const { data, pagination, loading, error, retry } = useApi(
    (signal) => fetchPgs(apiParamsFromFilters(filters, PAGE_SIZE), { signal }),
    [queryKey]
  );

  const heading = filters.locality.length === 1 ? `PGs in ${filters.locality[0]}` : 'PGs in Chennai';
  useDocumentTitle(heading);

  /** Merge changes into the URL. Any filter change goes back to page 1. */
  function updateFilters(changes, { resetPage = true } = {}) {
    const next = { ...filters, ...changes };
    if (resetPage) next.page = '';
    setSearchParams(searchParamsFromFilters(next));
  }
  const resetFilters = () => setSearchParams(searchParamsFromFilters({ ...EMPTY_FILTERS, q: filters.q, sort: filters.sort }));
  const clearEverything = () => setSearchParams(new URLSearchParams());

  function goToPage(page) {
    updateFilters({ page: String(page) }, { resetPage: false });
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="flex flex-col gap-5 border-b border-line pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{heading}</h1>
          <p className="mt-1.5 text-sm text-muted" aria-live="polite">
            {loading ? 'Searching…' : error ? ' ' : `${pagination?.total ?? 0} ${pagination?.total === 1 ? 'place' : 'places'} found`}
          </p>
        </div>
        <SearchBar value={filters.q} onSearch={(q) => updateFilters({ q, sort: q ? filters.sort : filters.sort === 'relevance' ? '' : filters.sort })} />
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[17rem_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6 pr-2">
            <FilterPanel filters={filters} onChange={updateFilters} onReset={resetFilters} activeCount={activeCount} />
          </div>
        </aside>

        <section aria-label="Results" className="min-w-0">
          <div ref={resultsTopRef} className="scroll-mt-24" />
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setDrawerOpen(true)} className="btn-secondary lg:hidden">
              <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
              {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[11px] text-white">{activeCount}</span>}
            </button>
            <ActiveFilterChips filters={filters} onChange={updateFilters} onReset={resetFilters} />
            <label className="ml-auto flex items-center gap-2 text-sm text-muted">
              <span className="hidden sm:inline">Sort by</span>
              <select value={filters.sort || (filters.q ? 'relevance' : 'newest')} onChange={(e) => updateFilters({ sort: e.target.value })}
                className="input w-auto cursor-pointer py-2 pr-8 font-medium" aria-label="Sort results">
                {filters.q && <option value="relevance">Best match</option>}
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>

          <Results
            data={data} loading={loading} error={error} retry={retry}
            onClear={activeCount || filters.q ? clearEverything : null} onClearAll={clearEverything}
          />

          {!loading && !error && pagination && (
            <div className="mt-10">
              <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={goToPage} />
            </div>
          )}
        </section>
      </div>

      {drawerOpen && (
        <FilterDrawer onClose={() => setDrawerOpen(false)} total={pagination?.total} loading={loading}>
          <FilterPanel filters={filters} onChange={updateFilters} onReset={resetFilters} activeCount={activeCount} />
        </FilterDrawer>
      )}
    </div>
  );
}

function Results({ data, loading, error, retry, onClear, onClearAll }) {
  if (loading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading results">
        {Array.from({ length: 6 }, (_, i) => <PgCardSkeleton key={i} />)}
      </div>
    );
  }
  if (error) {
    // 400 = the URL contains an invalid filter (e.g. someone edited it by hand)
    if (getStatus(error) === 400) {
      return (
        <ErrorState error={error} title="Some filters in the link are invalid"
          action={<button type="button" onClick={onClearAll} className="btn-primary">Reset filters</button>} />
      );
    }
    return <ErrorState error={error} onRetry={retry} title="We couldn't load listings" />;
  }
  if (!data?.length) {
    return (
      <EmptyState
        title="No PGs match your search"
        description="Try widening your budget, choosing another locality or removing a few facilities."
        action={onClear && <button type="button" onClick={onClear} className="btn-primary">Clear all filters</button>}
      />
    );
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {data.map((pg) => <PgCard key={pg._id} pg={pg} />)}
    </div>
  );
}

function SearchBar({ value, onSearch }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]); // keep in sync with the URL (Back button, Reset)

  return (
    <form role="search" className="flex max-w-2xl gap-2" onSubmit={(e) => { e.preventDefault(); onSearch(text.trim()); }}>
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100}
          placeholder="Search by PG name, area or keyword" aria-label="Search PGs" className="input pl-10" />
      </div>
      <button type="submit" className="btn-primary">Search</button>
    </form>
  );
}

function ActiveFilterChips({ filters, onChange, onReset }) {
  const chips = [
    ...filters.locality.map((v) => ({ key: `loc-${v}`, label: v, remove: () => onChange({ locality: filters.locality.filter((x) => x !== v) }) })),
    ...filters.sharingType.map((v) => ({ key: `sh-${v}`, label: sharingLabel(v), remove: () => onChange({ sharingType: filters.sharingType.filter((x) => x !== v) }) })),
    ...filters.facilities.map((v) => ({ key: `f-${v}`, label: facilityLabel(v), remove: () => onChange({ facilities: filters.facilities.filter((x) => x !== v) }) })),
    filters.minRent && { key: 'min', label: `Min ${formatRupees(Number(filters.minRent))}`, remove: () => onChange({ minRent: '' }) },
    filters.maxRent && { key: 'max', label: `Max ${formatRupees(Number(filters.maxRent))}`, remove: () => onChange({ maxRent: '' }) },
    filters.food && { key: 'food', label: filters.food === 'true' ? 'With food' : 'Without food', remove: () => onChange({ food: '' }) },
    filters.available && { key: 'av', label: 'Available only', remove: () => onChange({ available: '' }) },
    filters.q && { key: 'q', label: `“${filters.q}”`, remove: () => onChange({ q: '' }) },
  ].filter(Boolean);

  if (!chips.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <li key={c.key}>
          <button type="button" onClick={c.remove} aria-label={`Remove filter ${c.label}`}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-white py-1 pl-3 pr-2 text-xs font-medium text-ink-soft hover:border-ink-soft/30">
            {c.label} <X className="size-3.5 text-subtle" aria-hidden="true" />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li><button type="button" onClick={onReset} className="text-xs font-semibold text-brand hover:underline">Clear filters</button></li>
      )}
    </ul>
  );
}

/** Mobile filters: a slide-over panel. Esc or the backdrop closes it. */
function FilterDrawer({ children, onClose, total, loading }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close filters" onClick={onClose} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white shadow-float">
        <div className="flex items-center justify-end border-b border-line px-4 py-3">
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-surface" aria-label="Close filters" autoFocus>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-line p-4">
          <button type="button" onClick={onClose} className="btn-primary w-full">
            {loading ? 'Updating…' : `Show ${total ?? 0} ${total === 1 ? 'result' : 'results'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
