import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { BadgeCheck, Check, Minus, Plus, Scale, X } from 'lucide-react';
import ImageWithFallback from '../components/common/ImageWithFallback';
import { DemoBadge } from '../components/pg/Badges';
import { EmptyState, ErrorState, Spinner } from '../components/common/StateViews';
import { useCompare, MAX_COMPARE } from '../context/CompareContext';
import useApi from '../hooks/useApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { fetchPgs } from '../services/pgService';
import { facilityLabel, GENDER_LABELS, sharingLabel } from '../utils/constants';
import { daysAgoLabel, formatRupees } from '../utils/format';

const Yes = () => <span className="inline-flex items-center gap-1.5 font-medium text-brand"><Check className="size-4" aria-hidden="true" />Yes</span>;
const No = () => <span className="inline-flex items-center gap-1.5 text-subtle"><Minus className="size-4" aria-hidden="true" />No</span>;
const has = (pg, f) => (pg.facilities.includes(f) ? <Yes /> : <No />);
const HIGHLIGHTED = ['wifi', 'laundry', 'ac'];

/** Each row: a label and how to show that value for one PG. `best` marks the lowest number. */
const ROWS = [
  { label: 'Monthly rent', value: (pg) => formatRupees(pg.monthlyRent), number: (pg) => pg.monthlyRent, best: 'Lowest rent' },
  { label: 'Deposit', value: (pg) => formatRupees(pg.deposit), number: (pg) => pg.deposit, best: 'Lowest deposit' },
  { label: 'Location', value: (pg) => <>{pg.locality}<span className="block text-xs text-muted">{pg.address}</span></> },
  { label: 'Sharing', value: (pg) => sharingLabel(pg.sharingType) },
  { label: 'For', value: (pg) => GENDER_LABELS[pg.genderPreference] },
  { label: 'Food', value: (pg) => (pg.foodAvailability ? <Yes /> : <No />) },
  { label: 'Wi-Fi', value: (pg) => has(pg, 'wifi') },
  { label: 'Laundry', value: (pg) => has(pg, 'laundry') },
  { label: 'Air conditioning', value: (pg) => has(pg, 'ac') },
  {
    label: 'Other facilities',
    value: (pg) => {
      const others = pg.facilities.filter((f) => !HIGHLIGHTED.includes(f));
      return others.length ? others.map(facilityLabel).join(', ') : <span className="text-subtle">None listed</span>;
    },
  },
  { label: 'Availability', value: (pg) => (pg.availability ? <span className="font-medium text-brand">Rooms available</span> : <span className="font-medium text-danger">Currently full</span>) },
  { label: 'Verification', value: (pg) => (pg.isVerified ? <span className="inline-flex items-center gap-1 font-medium text-brand"><BadgeCheck className="size-4" aria-hidden="true" />Verified</span> : <span className="text-muted">Not verified</span>) },
  { label: 'Last updated', value: (pg) => daysAgoLabel(pg.freshness?.daysSinceUpdate) },
];

export default function ComparePage() {
  useDocumentTitle('Compare PGs');
  const { ids, removeFromCompare, clearCompare, keepOnly } = useCompare();
  const key = ids.join(',');

  const { data, loading, error, retry } = useApi(
    (signal) => (ids.length ? fetchPgs({ ids, limit: MAX_COMPARE }, { signal }) : Promise.resolve({ data: [] })),
    [key]
  );

  // Forget PGs that were deleted since they were added
  useEffect(() => {
    if (data) keepOnly(data.map((pg) => pg._id));
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the order in which the user added them
  const pgs = useMemo(() => ids.map((id) => data?.find((pg) => pg._id === id)).filter(Boolean), [data, ids]);

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Compare PGs</h1>
          <p className="mt-1.5 text-sm text-muted">Side by side, up to {MAX_COMPARE} at a time.</p>
        </div>
        {ids.length > 0 && <button type="button" onClick={clearCompare} className="btn-secondary self-start">Clear all</button>}
      </header>

      <div className="mt-8">
        {!ids.length ? (
          <EmptyState icon={Scale} title="Nothing to compare yet"
            description={`Use the “Compare” button on up to ${MAX_COMPARE} listings to see them side by side.`}
            action={<Link to="/pgs" className="btn-primary">Browse PGs</Link>} />
        ) : loading && !data ? (
          <Spinner label="Loading comparison" />
        ) : error ? (
          <ErrorState error={error} onRetry={retry} title="We couldn't load the comparison" />
        ) : (
          <CompareTable pgs={pgs} onRemove={removeFromCompare} />
        )}
      </div>
    </div>
  );
}

function CompareTable({ pgs, onRemove }) {
  const slots = pgs.length < MAX_COMPARE ? [...pgs, null] : pgs; // show an "add another" slot
  const lowest = (row) => (row.number && pgs.length > 1 ? Math.min(...pgs.map(row.number)) : null);

  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[44rem] table-fixed border-collapse text-sm">
        <caption className="sr-only">Comparison of selected PGs</caption>
        <colgroup>
          <col className="w-40" />
          {slots.map((pg, i) => <col key={pg?._id || `empty-${i}`} />)}
        </colgroup>
        <thead>
          <tr className="align-top">
            <th scope="col" className="sticky left-0 z-10 bg-white p-4 text-left text-xs font-semibold uppercase tracking-wide text-muted">PG</th>
            {slots.map((pg, i) => (
              <th key={pg?._id || `empty-${i}`} scope="col" className="border-l border-line p-4 text-left font-normal">
                {pg ? (
                  <div>
                    <div className="relative overflow-hidden rounded-xl">
                      <ImageWithFallback src={pg.images?.[0]} alt="" className="aspect-[4/3] w-full" />
                      <button type="button" onClick={() => onRemove(pg._id)} aria-label={`Remove ${pg.name} from comparison`}
                        className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/95 text-ink shadow-card hover:bg-white">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <Link to={`/pgs/${pg._id}`} className="mt-3 block font-semibold text-ink hover:text-brand hover:underline">{pg.name}</Link>
                    {pg.isDemo && <DemoBadge className="mt-2" />}
                  </div>
                ) : (
                  <Link to="/pgs" className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-sm font-medium text-muted hover:border-brand/40 hover:text-brand">
                    <Plus className="size-5" aria-hidden="true" /> Add another PG
                  </Link>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const min = lowest(row);
            return (
              <tr key={row.label} className="border-t border-line align-top">
                <th scope="row" className="sticky left-0 z-10 bg-surface p-4 text-left text-xs font-semibold uppercase tracking-wide text-muted">{row.label}</th>
                {slots.map((pg, i) => (
                  <td key={pg?._id || `empty-${i}`} className="border-l border-line p-4 text-ink">
                    {pg ? (
                      <>
                        <span className={row.number ? 'text-base font-semibold' : ''}>{row.value(pg)}</span>
                        {min !== null && row.number(pg) === min && (
                          <span className="mt-1 block text-xs font-semibold text-brand">{row.best}</span>
                        )}
                      </>
                    ) : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
