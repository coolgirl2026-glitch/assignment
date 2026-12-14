import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FACILITIES, LOCALITIES, SHARING_TYPES } from '../../utils/constants';
import { validateRent } from '../../utils/filters';
import useDebouncedValue from '../../hooks/useDebouncedValue';

/**
 * All listing filters. It is a "controlled" component: it receives the
 * current filters (read from the URL by the page) and reports changes through
 * onChange. It never stores filter state of its own, except the rent inputs
 * while the user is typing.
 */
export default function FilterPanel({ filters, onChange, onReset, activeCount }) {
  const toggleInList = (key, value) => {
    const list = filters[key];
    onChange({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">Filters</h2>
        <button type="button" onClick={onReset} disabled={activeCount === 0}
          className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:text-subtle disabled:no-underline">
          <RotateCcw className="size-3.5" aria-hidden="true" /> Reset
        </button>
      </div>

      <RentFilter minRent={filters.minRent} maxRent={filters.maxRent} onChange={onChange} />

      <fieldset>
        <legend className="label">Sharing</legend>
        <div className="grid grid-cols-2 gap-2">
          {SHARING_TYPES.map((s) => {
            const checked = filters.sharingType.includes(s.value);
            return (
              <label key={s.value}
                className={`flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
                  checked ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-soft hover:border-ink-soft/30'
                }`}>
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleInList('sharingType', s.value)} />
                {s.long}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Food included</legend>
        <div className="flex rounded-xl border border-line p-1" role="radiogroup">
          {[{ v: '', l: 'Any' }, { v: 'true', l: 'Yes' }, { v: 'false', l: 'No' }].map(({ v, l }) => (
            <label key={l} className={`flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-center text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
              filters.food === v ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}>
              <input type="radio" name="food" className="sr-only" checked={filters.food === v} onChange={() => onChange({ food: v })} />
              {l}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Availability</legend>
        <Checkbox
          label="Only show PGs with rooms available"
          checked={filters.available === 'true'}
          onChange={(checked) => onChange({ available: checked ? 'true' : '' })}
        />
      </fieldset>

      <fieldset>
        <legend className="label">Locality</legend>
        <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
          {LOCALITIES.map((loc) => (
            <Checkbox key={loc} label={loc} checked={filters.locality.includes(loc)} onChange={() => toggleInList('locality', loc)} />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Facilities</legend>
        <p className="-mt-0.5 mb-2 text-xs text-subtle">Shows PGs that have all selected facilities.</p>
        <div className="space-y-0.5">
          {FACILITIES.map((f) => (
            <Checkbox key={f.value} label={f.label} checked={filters.facilities.includes(f.value)} onChange={() => toggleInList('facilities', f.value)} />
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function Checkbox({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-ink-soft hover:text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="size-4 cursor-pointer rounded border-line accent-brand" />
      {label}
    </label>
  );
}

/**
 * Rent inputs apply automatically 500 ms after the user stops typing, and
 * only when the values are valid, so we don't fire an API call per keystroke.
 */
function RentFilter({ minRent, maxRent, onChange }) {
  const [draft, setDraft] = useState({ minRent, maxRent });
  const debounced = useDebouncedValue(draft, 500);
  const error = validateRent(draft.minRent, draft.maxRent);

  // When the URL changes from outside (Reset, Back button), show the new values.
  useEffect(() => setDraft({ minRent, maxRent }), [minRent, maxRent]);

  useEffect(() => {
    if (validateRent(debounced.minRent, debounced.maxRent)) return;
    if (debounced.minRent !== minRent || debounced.maxRent !== maxRent) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const input = (key, placeholder) => (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-subtle">₹</span>
      <input
        type="text" inputMode="numeric" placeholder={placeholder} aria-label={placeholder} value={draft[key]}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value.replace(/[^\d]/g, '').slice(0, 6) }))}
        aria-invalid={Boolean(error)} className="input pl-7"
      />
    </div>
  );

  return (
    <fieldset>
      <legend className="label">Monthly rent</legend>
      <div className="grid grid-cols-2 gap-2">
        {input('minRent', 'Min')}
        {input('maxRent', 'Max')}
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-danger" role="alert">{error}</p>}
    </fieldset>
  );
}
