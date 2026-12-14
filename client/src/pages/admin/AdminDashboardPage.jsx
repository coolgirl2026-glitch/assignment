import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  BadgeCheck, Building2, CircleCheck, CircleX, IndianRupee, Pencil, Plus, Search, Trash2, TriangleAlert,
} from 'lucide-react';
import Pagination from '../../components/common/Pagination';
import { EmptyState, ErrorState, Spinner } from '../../components/common/StateViews';
import { DemoBadge } from '../../components/pg/Badges';
import { useToast } from '../../context/ToastContext';
import useApi from '../../hooks/useApi';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { getErrorMessage } from '../../services/api';
import * as adminService from '../../services/adminService';
import { formatDate, formatRupees } from '../../utils/format';
import { sharingLabel } from '../../utils/constants';

const STATUS_OPTIONS = [
  { value: 'unverified', label: 'Unverified' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
];
const SOURCE_LABELS = { demo: 'Demo', 'owner-submitted': 'Owner submitted', 'admin-entered': 'Admin entered', imported: 'Imported' };

export default function AdminDashboardPage() {
  useDocumentTitle('Admin dashboard');
  const stats = useApi((signal) => adminService.fetchDashboard({ signal }), []);

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Admin</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Listings dashboard</h1>
        </div>
        <Link to="/admin/pgs/new" className="btn-primary self-start"><Plus className="size-4" aria-hidden="true" /> Add PG listing</Link>
      </header>

      <StatsGrid {...stats} />
      <ListingsTable onChanged={stats.retry} />
    </div>
  );
}

function StatsGrid({ data, loading, error, retry }) {
  if (error) return <div className="mt-8"><ErrorState error={error} onRetry={retry} title="Couldn't load statistics" /></div>;
  const cards = [
    { label: 'Total listings', value: data?.totalListings, icon: Building2, note: data ? `${data.demoListings} demo` : '' },
    { label: 'Available', value: data?.availableListings, icon: CircleCheck, tone: 'text-brand' },
    { label: 'Unavailable', value: data?.unavailableListings, icon: CircleX, tone: 'text-danger' },
    { label: 'Verified', value: data?.verifiedListings, icon: BadgeCheck, tone: 'text-brand', note: data ? `${data.byVerificationStatus.pending} pending review` : '' },
    { label: 'Average rent', value: data ? formatRupees(data.averageMonthlyRent) : undefined, icon: IndianRupee, note: data?.totalListings ? `${formatRupees(data.minMonthlyRent)} – ${formatRupees(data.maxMonthlyRent)}` : '' },
  ];
  return (
    <dl className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {cards.map(({ label, value, icon: Icon, tone = 'text-ink-soft', note }) => (
        <div key={label} className="card p-5">
          <div className="flex items-center justify-between">
            <dt className="text-sm font-medium text-muted">{label}</dt>
            <Icon className={`size-5 ${tone}`} aria-hidden="true" />
          </div>
          <dd className="mt-3 text-2xl font-bold text-ink">
            {loading && value === undefined ? <span className="inline-block h-7 w-16 animate-pulse rounded bg-surface-2" /> : value}
          </dd>
          {note && <p className="mt-1 text-xs text-subtle">{note}</p>}
        </div>
      ))}
    </dl>
  );
}

function ListingsTable({ onChanged }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ verificationStatus: '', source: '', available: '' });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedQ = useDebouncedValue(q.trim(), 400);

  const { data, pagination, loading, error, retry } = useApi(
    (signal) => adminService.fetchAdminPgs({ q: debouncedQ, ...filters, page, limit: 10 }, { signal }),
    [debouncedQ, filters.verificationStatus, filters.source, filters.available, page]
  );
  useEffect(() => { if (data) setRows(data); }, [data]);

  const setFilter = (key) => (e) => { setFilters((f) => ({ ...f, [key]: e.target.value })); setPage(1); };

  /** Run an admin action on one row, update it in place, refresh the stats. */
  async function runAction(pg, action, successMessage) {
    setBusyId(pg._id);
    try {
      const updated = await action();
      setRows((list) => list.map((r) => (r._id === updated._id ? updated : r)));
      toast.success(successMessage);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    const pg = toDelete;
    setBusyId(pg._id);
    try {
      await adminService.deletePg(pg._id);
      toast.success(`Deleted “${pg.name}”`);
      setToDelete(null);
      onChanged();
      if (rows.length === 1 && page > 1) setPage((p) => p - 1);
      else retry();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-10" aria-labelledby="all-listings">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="all-listings" className="text-lg font-semibold text-ink">All listings</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search listings" aria-label="Search listings" className="input py-2 pl-9 sm:w-56" maxLength={100} />
          </div>
          <select value={filters.verificationStatus} onChange={setFilter('verificationStatus')} aria-label="Filter by verification" className="input w-auto py-2">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={filters.source} onChange={setFilter('source')} aria-label="Filter by source" className="input w-auto py-2">
            <option value="">All sources</option>
            {Object.entries(SOURCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select value={filters.available} onChange={setFilter('available')} aria-label="Filter by availability" className="input w-auto py-2">
            <option value="">Any availability</option>
            <option value="true">Available</option>
            <option value="false">Unavailable</option>
          </select>
        </div>
      </div>

      <div className="mt-5">
        {loading && !rows.length ? <Spinner label="Loading listings" />
          : error ? <ErrorState error={error} onRetry={retry} title="Couldn't load listings" />
            : !data?.length ? (
              <EmptyState title="No listings found" description="Try different filters, or add a new listing."
                action={<Link to="/admin/pgs/new" className="btn-primary"><Plus className="size-4" aria-hidden="true" /> Add PG listing</Link>} />
            ) : (
              <div className={`overflow-x-auto rounded-2xl border border-line transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <table className="w-full min-w-[56rem] text-sm">
                  <thead className="bg-surface text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Listing</th>
                      <th scope="col" className="px-4 py-3">Rent</th>
                      <th scope="col" className="px-4 py-3">Available</th>
                      <th scope="col" className="px-4 py-3">Verification</th>
                      <th scope="col" className="px-4 py-3">Updated</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((pg) => (
                      <tr key={pg._id} className="align-middle hover:bg-surface/60">
                        <td className="px-4 py-3">
                          <Link to={`/pgs/${pg._id}`} className="font-semibold text-ink hover:text-brand hover:underline">{pg.name}</Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span>{pg.locality} · {sharingLabel(pg.sharingType)}</span>
                            {pg.isDemo ? <DemoBadge /> : <span className="rounded-full bg-surface-2 px-2 py-0.5">{SOURCE_LABELS[pg.source]}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">{formatRupees(pg.monthlyRent)}</td>
                        <td className="px-4 py-3">
                          <Switch checked={pg.availability} disabled={busyId === pg._id} label={`Availability of ${pg.name}`}
                            onChange={(value) => runAction(pg, () => adminService.setAvailability(pg._id, value), value ? 'Marked as available' : 'Marked as unavailable')} />
                        </td>
                        <td className="px-4 py-3">
                          <select value={pg.verificationStatus} disabled={busyId === pg._id} aria-label={`Verification status of ${pg.name}`}
                            onChange={(e) => runAction(pg, () => adminService.setVerification(pg._id, e.target.value), `Status set to ${e.target.value}`)}
                            className="input w-36 py-1.5">
                            {STATUS_OPTIONS.map((s) => (
                              // Demo listings can never be verified (the server enforces this too)
                              <option key={s.value} value={s.value} disabled={pg.isDemo && s.value === 'verified'}>
                                {s.label}{pg.isDemo && s.value === 'verified' ? ' (not for demo)' : ''}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-muted">{formatDate(pg.lastUpdatedAt)}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <Link to={`/admin/pgs/${pg._id}/edit`} className="btn-ghost px-2.5 py-2" aria-label={`Edit ${pg.name}`}><Pencil className="size-4" aria-hidden="true" /></Link>
                            <button type="button" onClick={() => setToDelete(pg)} disabled={busyId === pg._id} className="btn-ghost px-2.5 py-2 text-danger hover:bg-danger-50" aria-label={`Delete ${pg.name}`}>
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </div>

      {pagination && !error && <div className="mt-6"><Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} /></div>}

      {toDelete && <ConfirmDelete pg={toDelete} busy={busyId === toDelete._id} onCancel={() => setToDelete(null)} onConfirm={confirmDelete} />}
    </section>
  );
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-surface-2 ring-1 ring-inset ring-line'}`}>
      <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function ConfirmDelete({ pg, busy, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onCancel();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-desc">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Cancel" onClick={() => !busy && onCancel()} />
      <div className="card relative w-full max-w-md p-6">
        <span className="grid size-11 place-items-center rounded-full bg-danger-50 text-danger"><TriangleAlert className="size-5" aria-hidden="true" /></span>
        <h2 id="delete-title" className="mt-4 text-lg font-semibold text-ink">Delete this listing?</h2>
        <p id="delete-desc" className="mt-2 text-sm text-muted">
          “{pg.name}” will be permanently removed, along with any users' favourites for it. This can't be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary" autoFocus>Cancel</button>
          <button type="button" onClick={onConfirm} disabled={busy} className="btn bg-danger text-white hover:bg-danger/90">{busy ? 'Deleting…' : 'Delete listing'}</button>
        </div>
      </div>
    </div>
  );
}
