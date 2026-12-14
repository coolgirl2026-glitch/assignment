import { useState } from 'react';
import { useNavigate } from 'react-router';
import { MapPin, Search, Users, Wallet } from 'lucide-react';
import { BUDGETS, LOCALITIES, SHARING_TYPES } from '../../utils/constants';
import { budgetToRange, searchParamsFromFilters, EMPTY_FILTERS } from '../../utils/filters';

/**
 * The home page search panel. It doesn't fetch anything itself: it turns
 * the choices into URL parameters and navigates to /pgs, where the listings
 * page reads them from the URL and calls the API.
 */
export default function HeroSearch() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ q: '', locality: '', budget: '', sharingType: '' });
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function handleSubmit(e) {
    e.preventDefault();
    const params = searchParamsFromFilters({
      ...EMPTY_FILTERS,
      q: form.q,
      locality: form.locality ? [form.locality] : [],
      sharingType: form.sharingType ? [form.sharingType] : [],
      ...budgetToRange(form.budget),
    });
    navigate(`/pgs${params.toString() ? `?${params}` : ''}`);
  }

  const fieldWrap = 'flex flex-col gap-1 rounded-xl px-4 py-2.5 transition-colors focus-within:bg-surface hover:bg-surface';
  const fieldLabel = 'flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted';
  const control = 'w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:font-normal placeholder:text-subtle';

  return (
    <form onSubmit={handleSubmit} role="search" aria-label="Search PGs"
      className="grid gap-1 rounded-2xl border border-line bg-white p-2 shadow-float md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-center">
      <label className={fieldWrap}>
        <span className={fieldLabel}><Search className="size-3.5" aria-hidden="true" /> Search</span>
        <input type="search" value={form.q} onChange={update('q')} maxLength={100} placeholder="PG name, area or keyword" className={control} />
      </label>
      <label className={`${fieldWrap} md:border-l md:border-line md:rounded-none`}>
        <span className={fieldLabel}><MapPin className="size-3.5" aria-hidden="true" /> Locality</span>
        <select value={form.locality} onChange={update('locality')} className={`${control} cursor-pointer`}>
          <option value="">All of Chennai</option>
          {LOCALITIES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <label className={`${fieldWrap} md:border-l md:border-line md:rounded-none`}>
        <span className={fieldLabel}><Wallet className="size-3.5" aria-hidden="true" /> Budget</span>
        <select value={form.budget} onChange={update('budget')} className={`${control} cursor-pointer`}>
          <option value="">Any budget</option>
          {BUDGETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
      </label>
      <label className={`${fieldWrap} md:border-l md:border-line md:rounded-none`}>
        <span className={fieldLabel}><Users className="size-3.5" aria-hidden="true" /> Sharing</span>
        <select value={form.sharingType} onChange={update('sharingType')} className={`${control} cursor-pointer`}>
          <option value="">Any sharing</option>
          {SHARING_TYPES.map((s) => <option key={s.value} value={s.value}>{s.long}</option>)}
        </select>
      </label>
      <button type="submit" className="btn-primary h-12 px-6 md:ml-1">
        <Search className="size-4" aria-hidden="true" /> Search
      </button>
    </form>
  );
}
