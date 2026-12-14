import { Link } from 'react-router';
import { Heart, Scale, X } from 'lucide-react';
import { useFavourites } from '../../context/FavouritesContext';
import { useCompare, MAX_COMPARE } from '../../context/CompareContext';

/** Heart button. `variant="overlay"` sits on top of a card photo. */
export function FavouriteButton({ pg, variant = 'overlay', className = '' }) {
  const { isFavourite, toggleFavourite } = useFavourites();
  const saved = isFavourite(pg._id);
  const label = saved ? `Remove ${pg.name} from favourites` : `Save ${pg.name} to favourites`;

  if (variant === 'overlay') {
    return (
      <button type="button" onClick={() => toggleFavourite(pg)} aria-label={label} aria-pressed={saved} title={saved ? 'Saved' : 'Save'}
        className={`relative z-10 grid size-9 place-items-center rounded-full bg-white/95 shadow-card transition hover:scale-105 ${className}`}>
        <Heart className={`size-[18px] ${saved ? 'fill-rose-500 text-rose-500' : 'text-ink'}`} aria-hidden="true" />
      </button>
    );
  }
  return (
    <button type="button" onClick={() => toggleFavourite(pg)} aria-pressed={saved} aria-label={label}
      className={`btn-secondary ${saved ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-50' : ''} ${className}`}>
      <Heart className={`size-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} aria-hidden="true" />
      {saved ? 'Saved' : 'Save'}
    </button>
  );
}

/** Add/remove from the compare list (max 3). */
export function CompareButton({ pg, variant = 'chip', className = '' }) {
  const { isComparing, toggleCompare, isFull } = useCompare();
  const active = isComparing(pg._id);
  const disabledHint = !active && isFull ? ` (limit of ${MAX_COMPARE} reached)` : '';
  const label = active ? `Remove ${pg.name} from comparison` : `Add ${pg.name} to comparison${disabledHint}`;

  if (variant === 'chip') {
    return (
      <button type="button" onClick={() => toggleCompare(pg)} aria-pressed={active} aria-label={label}
        className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          active ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-soft hover:border-ink-soft/30'
        } ${className}`}>
        <Scale className="size-3.5" aria-hidden="true" /> {active ? 'Comparing' : 'Compare'}
      </button>
    );
  }
  return (
    <button type="button" onClick={() => toggleCompare(pg)} aria-pressed={active} aria-label={label}
      className={`btn-secondary ${active ? 'border-brand bg-brand-50 text-brand hover:bg-brand-50' : ''} ${className}`}>
      <Scale className="size-4" aria-hidden="true" /> {active ? 'In comparison' : 'Compare'}
    </button>
  );
}

/** Floating bar shown when at least one PG is selected for comparison. */
export function CompareBar() {
  const { count, clearCompare } = useCompare();
  if (!count) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-white py-2 pl-4 pr-2 shadow-float">
        <Scale className="size-4 text-brand" aria-hidden="true" />
        <span className="text-sm font-medium text-ink">{count} of {MAX_COMPARE} selected</span>
        <Link to="/compare" className="btn-primary py-2">Compare now</Link>
        <button type="button" onClick={clearCompare} aria-label="Clear comparison" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
