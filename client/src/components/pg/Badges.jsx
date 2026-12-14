import { BadgeCheck, CircleX, Clock, FlaskConical, ShieldQuestion } from 'lucide-react';
import { daysAgoLabel } from '../../utils/format';

const base = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none';

/** Shown on every sample listing so it is never mistaken for a real PG. */
export function DemoBadge({ className = '' }) {
  return (
    <span className={`${base} bg-warn-50 text-warn ring-1 ring-warn/20 ${className}`} title="Sample data for demonstration, not a real property">
      <FlaskConical className="size-3.5" aria-hidden="true" /> Demo listing
    </span>
  );
}

/**
 * Uses the server-computed `isVerified` (false for demo listings even if the
 * stored status were wrong), never the raw verificationStatus alone.
 */
export function VerificationBadge({ pg, className = '' }) {
  if (pg.isVerified) {
    return (
      <span className={`${base} bg-brand-50 text-brand ring-1 ring-brand/20 ${className}`}>
        <BadgeCheck className="size-3.5" aria-hidden="true" /> Verified
      </span>
    );
  }
  const label = { pending: 'Verification pending', rejected: 'Verification failed' }[pg.verificationStatus] || 'Not verified';
  return (
    <span className={`${base} bg-surface-2 text-muted ${className}`}>
      <ShieldQuestion className="size-3.5" aria-hidden="true" /> {label}
    </span>
  );
}

export function AvailabilityBadge({ available, className = '' }) {
  return available ? (
    <span className={`${base} bg-white/95 text-brand ring-1 ring-line ${className}`}>
      <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" /> Rooms available
    </span>
  ) : (
    <span className={`${base} bg-white/95 text-danger ring-1 ring-line ${className}`}>
      <CircleX className="size-3.5" aria-hidden="true" /> Currently full
    </span>
  );
}

const FRESHNESS_STYLES = {
  fresh: 'text-brand',
  ageing: 'text-warn',
  stale: 'text-danger',
};

/** "Updated 5 days ago": helps users judge how current the information is. */
export function FreshnessNote({ freshness, className = '' }) {
  if (!freshness) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${FRESHNESS_STYLES[freshness.status] || 'text-muted'} ${className}`}>
      <Clock className="size-3.5" aria-hidden="true" />
      Updated {daysAgoLabel(freshness.daysSinceUpdate)}
      {freshness.status === 'stale' && <span className="sr-only"> (information may be out of date)</span>}
    </span>
  );
}
