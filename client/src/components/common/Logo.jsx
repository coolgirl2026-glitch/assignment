import { Link } from 'react-router';
import { House } from 'lucide-react';

export default function Logo({ inverted = false }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label="StayFinder home">
      <span className="grid size-9 place-items-center rounded-xl bg-brand text-white shadow-sm">
        <House className="size-5" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className={`text-lg font-bold tracking-tight ${inverted ? 'text-white' : 'text-ink'}`}>
        Stay<span className="text-brand">Finder</span>
      </span>
    </Link>
  );
}
