import { Link } from 'react-router';
import Logo from '../common/Logo';

const POPULAR = ['Velachery', 'Adyar', 'OMR - Sholinganallur', 'T. Nagar', 'Anna Nagar', 'Guindy'];

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            Find a place that feels like home. StayFinder brings PG accommodation across Chennai into one place, so you can compare budgets, sharing and facilities without the guesswork.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink">Explore</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/pgs" className="text-muted hover:text-ink">All PG listings</Link></li>
            <li><Link to="/pgs?available=true" className="text-muted hover:text-ink">Available now</Link></li>
            <li><Link to="/pgs?food=true" className="text-muted hover:text-ink">PGs with food</Link></li>
            <li><Link to="/pgs?sort=rent_asc" className="text-muted hover:text-ink">Budget friendly</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink">Popular localities</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {POPULAR.map((loc) => (
              <li key={loc}>
                <Link to={`/pgs?locality=${encodeURIComponent(loc)}`} className="text-muted hover:text-ink">PGs in {loc}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} StayFinder. Built as a learning project.</p>
          <p>Listings marked “Demo listing” are sample data and not real properties.</p>
        </div>
      </div>
    </footer>
  );
}
