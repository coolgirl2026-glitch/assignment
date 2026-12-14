import { Link } from 'react-router';
import { ArrowRight, BadgeCheck, Clock, Info, Layers, MapPin, SlidersHorizontal } from 'lucide-react';
import HeroSearch from '../components/pg/HeroSearch';
import PgCard, { PgCardSkeleton } from '../components/pg/PgCard';
import { EmptyState, ErrorState } from '../components/common/StateViews';
import useApi from '../hooks/useApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { fetchPgs } from '../services/pgService';

const POPULAR_LOCALITIES = [
  { name: 'Velachery', note: 'MRTS access, close to tech parks' },
  { name: 'OMR - Sholinganallur', note: 'Heart of the IT corridor' },
  { name: 'Adyar', note: 'Quiet, leafy residential streets' },
  { name: 'T. Nagar', note: 'Central, shopping and transit hub' },
  { name: 'Anna Nagar', note: 'Planned neighbourhood, parks nearby' },
  { name: 'Guindy', note: 'Metro, colleges and industrial estate' },
];

const REASONS = [
  { icon: Layers, title: 'Every option in one place', text: 'Stop jumping between groups, brokers and listing sites. Compare PGs across Chennai on a single page.' },
  { icon: SlidersHorizontal, title: 'Filters that matter', text: 'Narrow down by locality, budget, sharing, food and the facilities you actually need.' },
  { icon: BadgeCheck, title: 'Honest verification', text: 'A listing is only marked verified after an admin checks it. Sample data is always clearly labelled.' },
  { icon: Clock, title: 'Freshness you can see', text: 'Every listing shows when it was last updated, so you know how current the details are.' },
];

function FeaturedListings() {
  const { data, loading, error, retry } = useApi(
    (signal) => fetchPgs({ available: true, sort: 'recently_updated', limit: 6 }, { signal }),
    []
  );

  if (loading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading listings">
        {Array.from({ length: 6 }, (_, i) => <PgCardSkeleton key={i} />)}
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={retry} title="We couldn't load listings" />;
  if (!data?.length) {
    return <EmptyState title="No listings yet" description="New PGs will appear here as soon as they're added." />;
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((pg) => <PgCard key={pg._id} pg={pg} />)}
    </div>
  );
}

export default function HomePage() {
  useDocumentTitle(null);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(15_27_45/0.06)_1px,transparent_0)] [background-size:24px_24px]" aria-hidden="true" />
        <div className="container-page relative py-16 sm:py-24">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink-soft">
              <MapPin className="size-3.5 text-brand" aria-hidden="true" /> PG accommodation across Chennai
            </p>
            <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Find your next place<br className="hidden sm:block" /> to call <span className="text-brand">home.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Search PGs by locality, budget and sharing preference. Compare rent, deposits and facilities in one place, built for students and working professionals.
            </p>
          </div>
          <div className="mt-10">
            <HeroSearch />
          </div>
          <p className="mt-4 flex items-start gap-1.5 text-xs text-muted">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            StayFinder is in early access: listings currently shown are demonstration data, not real properties.
          </p>
        </div>
      </section>

      {/* Featured listings */}
      <section className="container-page pt-16 sm:pt-20" aria-labelledby="featured-heading">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="featured-heading" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Featured stays</h2>
            <p className="mt-2 text-muted">Available now and recently updated.</p>
          </div>
          <Link to="/pgs?available=true" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
            View all listings <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <FeaturedListings />
      </section>

      {/* Popular localities */}
      <section className="container-page pt-20" aria-labelledby="localities-heading">
        <h2 id="localities-heading" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Popular Chennai localities</h2>
        <p className="mt-2 text-muted">Start with the neighbourhoods people search most.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_LOCALITIES.map((loc) => (
            <li key={loc.name} className="min-w-0">
              <Link to={`/pgs?locality=${encodeURIComponent(loc.name)}`}
                className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-5 transition-all hover:border-brand/30 hover:shadow-card">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                  <MapPin className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{loc.name}</span>
                  <span className="block truncate text-sm text-muted">{loc.note}</span>
                </span>
                <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Why StayFinder */}
      <section className="container-page pt-20" aria-labelledby="why-heading">
        <div className="rounded-3xl bg-ink px-6 py-12 text-white sm:px-12 sm:py-16">
          <div className="max-w-2xl">
            <h2 id="why-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">Why StayFinder?</h2>
            <p className="mt-3 text-white/70">Finding a PG shouldn't mean dozens of calls and spreadsheets. We make the search simple and transparent.</p>
          </div>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {REASONS.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <span className="grid size-11 place-items-center rounded-xl bg-white/10 text-emerald-300">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{text}</p>
              </div>
            ))}
          </div>
          <Link to="/pgs" className="btn mt-10 bg-white text-ink hover:bg-brand-50">
            Start exploring <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
