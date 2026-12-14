import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { Heart, Info } from 'lucide-react';
import PgCard, { PgCardSkeleton } from '../components/pg/PgCard';
import { EmptyState, ErrorState } from '../components/common/StateViews';
import { useAuth } from '../context/AuthContext';
import { useFavourites } from '../context/FavouritesContext';
import useApi from '../hooks/useApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { fetchFavourites } from '../services/favouriteService';
import { fetchPgs } from '../services/pgService';

export default function FavouritesPage() {
  useDocumentTitle('Favourites');
  const { user, initialising } = useAuth();
  const { ids, syncing, pruneMissing } = useFavourites();

  // Load the full PG data once per user (not on every heart click: the list
  // below is filtered by `ids`, so removing a favourite updates instantly).
  const { data, loading, error, retry } = useApi(async (signal) => {
    if (initialising || syncing) return { data: null };
    if (user) {
      const body = await fetchFavourites({ signal });
      return { data: body.data.map((fav) => fav.pg) };
    }
    if (!ids.length) return { data: [] };
    return fetchPgs({ ids, limit: 50 }, { signal });
  }, [user?._id, initialising, syncing]);

  // Guests: forget ids of PGs that no longer exist
  useEffect(() => {
    if (!user && data) pruneMissing(data.map((pg) => pg._id));
  }, [data, user, pruneMissing]);

  const visible = useMemo(() => (data || []).filter((pg) => ids.includes(pg._id)), [data, ids]);
  const isLoading = loading || initialising || syncing || data === null;

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="border-b border-line pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Your favourites</h1>
        <p className="mt-1.5 text-sm text-muted">
          {isLoading ? 'Loading…' : `${visible.length} saved ${visible.length === 1 ? 'PG' : 'PGs'}`}
        </p>
      </header>

      {!user && !initialising && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
            Your favourites are saved on this device only. Log in to keep them on your account. They'll be moved over automatically.
          </p>
          <Link to="/login?next=/favourites" className="btn-primary shrink-0">Log in to sync</Link>
        </div>
      )}

      <div className="mt-8">
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => <PgCardSkeleton key={i} />)}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={retry} title="We couldn't load your favourites" />
        ) : visible.length === 0 ? (
          <EmptyState icon={Heart} title="No favourites yet"
            description="Tap the heart on any PG to save it here and come back to it later."
            action={<Link to="/pgs" className="btn-primary">Browse PGs</Link>} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((pg) => <PgCard key={pg._id} pg={pg} />)}
          </div>
        )}
      </div>
    </div>
  );
}
