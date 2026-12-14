import { Link, useLocation } from 'react-router';
import { ArrowRight, MapPin, Users, Utensils } from 'lucide-react';
import ImageWithFallback from '../common/ImageWithFallback';
import { AvailabilityBadge, DemoBadge, FreshnessNote, VerificationBadge } from './Badges';
import { facilityIcon } from './facilityIcons';
import { CompareButton, FavouriteButton } from './ActionButtons';
import { facilityLabel, GENDER_LABELS, sharingLabel } from '../../utils/constants';
import { formatRupees } from '../../utils/format';

const MAX_FACILITIES = 4;

export default function PgCard({ pg }) {
  const location = useLocation();
  const detailsUrl = `/pgs/${pg._id}`;
  // Remember where the user came from, so "Back to results" keeps their filters.
  const linkState = { from: `${location.pathname}${location.search}` };
  const extraFacilities = pg.facilities.length - MAX_FACILITIES;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-shadow duration-200 hover:shadow-card-hover">
      <div className="relative aspect-[4/3] overflow-hidden">
        <ImageWithFallback
          src={pg.images?.[0]}
          alt={`Room at ${pg.name}`}
          className="size-full transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          <AvailabilityBadge available={pg.availability} />
          {pg.isDemo && <DemoBadge />}
        </div>
        <FavouriteButton pg={pg} className="absolute right-3 top-3" />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-1 text-xs font-medium text-muted">
          <MapPin className="size-3.5" aria-hidden="true" /> {pg.locality}, {pg.city || 'Chennai'}
        </p>
        <h3 className="mt-1.5 line-clamp-1 text-base font-semibold text-ink">
          {/* Stretched link: the whole card is clickable, but only one link is announced to screen readers */}
          <Link to={detailsUrl} state={linkState} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {pg.name}
          </Link>
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1"><Users className="size-4" aria-hidden="true" />{sharingLabel(pg.sharingType)}</span>
          <span>{GENDER_LABELS[pg.genderPreference]}</span>
          {pg.foodAvailability && (
            <span className="inline-flex items-center gap-1"><Utensils className="size-4" aria-hidden="true" />Food included</span>
          )}
        </div>

        {pg.facilities.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Facilities">
            {pg.facilities.slice(0, MAX_FACILITIES).map((f) => {
              const Icon = facilityIcon(f);
              return (
                <li key={f} className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs text-ink-soft">
                  <Icon className="size-3.5 text-muted" aria-hidden="true" /> {facilityLabel(f)}
                </li>
              );
            })}
            {extraFacilities > 0 && (
              <li className="rounded-lg bg-surface px-2 py-1 text-xs font-medium text-muted">+{extraFacilities} more</li>
            )}
          </ul>
        )}

        <div className="mb-5 mt-4 flex flex-wrap items-center gap-2">
          <VerificationBadge pg={pg} />
          <FreshnessNote freshness={pg.freshness} />
          <CompareButton pg={pg} className="ml-auto" />
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <p>
            <span className="text-xl font-bold text-ink">{formatRupees(pg.monthlyRent)}</span>
            <span className="text-sm text-muted"> /month</span>
          </p>
          <span className="relative z-10 inline-flex items-center gap-1 text-sm font-semibold text-brand group-hover:underline">
            View details <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function PgCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white" aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse bg-surface-2" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-1/3 animate-pulse rounded bg-surface-2" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-surface-2" />
        <div className="flex gap-2 pt-2">
          <div className="h-6 w-16 animate-pulse rounded-lg bg-surface-2" />
          <div className="h-6 w-16 animate-pulse rounded-lg bg-surface-2" />
          <div className="h-6 w-16 animate-pulse rounded-lg bg-surface-2" />
        </div>
        <div className="h-6 w-24 animate-pulse rounded bg-surface-2 pt-4" />
      </div>
    </div>
  );
}
