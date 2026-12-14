import { Link, useLocation, useParams } from 'react-router';
import {
  ArrowLeft, BadgeCheck, CalendarCheck, Clock, FlaskConical, ListChecks, MapPin, Phone, ShieldQuestion,
  Mail, User, Users, Utensils, UtensilsCrossed,
} from 'lucide-react';
import ImageGallery from '../components/pg/ImageGallery';
import { AvailabilityBadge, DemoBadge, VerificationBadge } from '../components/pg/Badges';
import { facilityIcon } from '../components/pg/facilityIcons';
import { CompareButton, FavouriteButton } from '../components/pg/ActionButtons';
import { EmptyState, ErrorState, Spinner } from '../components/common/StateViews';
import useApi from '../hooks/useApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { fetchPg } from '../services/pgService';
import { getStatus } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { facilityLabel, GENDER_LABELS, sharingLabel } from '../utils/constants';
import { daysAgoLabel, formatDate, formatRupees } from '../utils/format';

export default function PgDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const backTo = location.state?.from?.startsWith('/pgs') ? location.state.from : '/pgs';

  const { data: pg, loading, error, retry } = useApi((signal) => fetchPg(id, { signal }), [id]);
  useDocumentTitle(pg?.name || (loading ? 'Loading' : 'PG details'));

  const backLink = (
    <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to results
    </Link>
  );

  if (loading) return <div className="container-page py-10">{backLink}<Spinner label="Loading PG details" /></div>;

  if (error) {
    const status = getStatus(error);
    return (
      <div className="container-page py-10">
        {backLink}
        <div className="mt-8">
          {status === 404 || status === 400 ? (
            <EmptyState title="This PG could not be found" description="It may have been removed, or the link is incorrect."
              action={<Link to="/pgs" className="btn-primary">Browse all PGs</Link>} />
          ) : (
            <ErrorState error={error} onRetry={retry} title="We couldn't load this PG" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-10">
      {backLink}

      {pg.isDemo && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-warn/20 bg-warn-50 px-4 py-3 text-sm text-warn" role="note">
          <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p><strong className="font-semibold">Demo listing:</strong> this is sample data used to demonstrate StayFinder. It is not a real property and cannot be booked or verified.</p>
        </div>
      )}

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <VerificationBadge pg={pg} />
          {pg.isDemo && <DemoBadge />}
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-4xl">{pg.name}</h1>
        <p className="mt-2 flex items-center gap-1.5 text-muted">
          <MapPin className="size-4" aria-hidden="true" />
          <span>
            <Link to={`/pgs?locality=${encodeURIComponent(pg.locality)}`} className="hover:text-ink hover:underline">{pg.locality}</Link>
            {`, ${pg.city}`}
          </span>
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          <ImageGallery images={pg.images} name={pg.name} />

          <QuickFacts pg={pg} />

          <Section title="About this PG">
            <p className="whitespace-pre-line leading-relaxed text-ink-soft">{pg.description}</p>
          </Section>

          <Section title="Facilities">
            {pg.facilities.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {pg.facilities.map((f) => {
                  const Icon = facilityIcon(f);
                  return (
                    <li key={f} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm text-ink">
                      <Icon className="size-5 text-brand" aria-hidden="true" /> {facilityLabel(f)}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-muted">No facilities listed.</p>}
          </Section>

          <Section title="House rules">
            {pg.houseRules.length ? (
              <ul className="space-y-2.5">
                {pg.houseRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-3 text-sm text-ink-soft">
                    <ListChecks className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" /> {rule}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No house rules listed.</p>}
          </Section>

          <Section title="Location">
            <p className="flex items-start gap-3 text-sm text-ink-soft">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
              <span>{pg.address}<br /><span className="text-muted">{pg.locality}, {pg.city}</span></span>
            </p>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <PriceCard pg={pg} />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="border-t border-line pt-8">
      <h2 className="mb-4 text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function QuickFacts({ pg }) {
  const facts = [
    { icon: Users, label: 'Sharing', value: sharingLabel(pg.sharingType) },
    { icon: User, label: 'For', value: GENDER_LABELS[pg.genderPreference] },
    { icon: pg.foodAvailability ? Utensils : UtensilsCrossed, label: 'Food', value: pg.foodAvailability ? 'Included' : 'Not included' },
    { icon: CalendarCheck, label: 'Status', value: pg.availability ? 'Rooms available' : 'Currently full' },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-2xl bg-surface p-4">
          <Icon className="size-5 text-brand" aria-hidden="true" />
          <dt className="mt-3 text-xs font-medium text-muted">{label}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PriceCard({ pg }) {
  return (
    <div className="card p-6">
      <AvailabilityBadge available={pg.availability} />
      <p className="mt-3 whitespace-nowrap">
        <span className="text-3xl font-bold text-ink">{formatRupees(pg.monthlyRent)}</span>
        <span className="text-muted"> /month</span>
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <FavouriteButton pg={pg} variant="button" />
        <CompareButton pg={pg} variant="button" />
      </div>

      <dl className="mt-6 divide-y divide-line text-sm">
        <Row label="Security deposit" value={formatRupees(pg.deposit)} />
        <Row label="Sharing" value={sharingLabel(pg.sharingType)} />
        <Row label="Food" value={pg.foodAvailability ? 'Included' : 'Not included'} />
      </dl>

      <div className="mt-6 space-y-3 rounded-xl bg-surface p-4 text-sm">
        <p className="flex items-start gap-2.5">
          {pg.isVerified
            ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
            : <ShieldQuestion className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />}
          <span>
            <span className="font-semibold text-ink">{pg.isVerified ? 'Verified listing' : 'Not verified'}</span>
            <span className="block text-muted">
              {pg.isVerified
                ? `Last verified on ${formatDate(pg.lastVerifiedAt)}`
                : pg.isDemo ? 'Demo listings are never verified.' : 'Details have not been checked by StayFinder yet.'}
            </span>
          </span>
        </p>
        <p className="flex items-start gap-2.5">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
          <span>
            <span className="font-semibold text-ink">Last updated {daysAgoLabel(pg.freshness?.daysSinceUpdate)}</span>
            <span className="block text-muted">
              {formatDate(pg.lastUpdatedAt)}
              {pg.freshness?.status === 'stale' && ' · details may be out of date'}
            </span>
          </span>
        </p>
      </div>

      <ContactBlock pg={pg} />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}

/**
 * The API only includes `contact` when the viewer is allowed to see it
 * (decided on the server), so the UI simply shows it if it is present.
 */
function ContactBlock({ pg }) {
  const { user } = useAuth();
  const c = pg.contact;
  if (c && (c.phone || c.email || c.name)) {
    return (
      <div className="mt-6 border-t border-line pt-5 text-sm">
        <h3 className="font-semibold text-ink">Contact</h3>
        <ul className="mt-3 space-y-2 text-ink-soft">
          {c.name && <li className="flex items-center gap-2"><User className="size-4 text-muted" aria-hidden="true" />{c.name}</li>}
          {c.phone && <li><a href={`tel:${c.phone.replace(/[\s-]/g, '')}`} className="flex items-center gap-2 hover:text-brand"><Phone className="size-4 text-muted" aria-hidden="true" />{c.phone}</a></li>}
          {c.email && <li><a href={`mailto:${c.email}`} className="flex items-center gap-2 hover:text-brand"><Mail className="size-4 text-muted" aria-hidden="true" />{c.email}</a></li>}
        </ul>
      </div>
    );
  }
  return (
    <p className="mt-6 border-t border-line pt-5 text-xs leading-relaxed text-muted">
      {pg.isDemo
        ? 'Demo listings have no contact details.'
        : user ? "The owner hasn't made contact details public for this listing." : <>Contact details are shared only for listings whose owners have allowed it, and only with <Link to={`/login?next=${encodeURIComponent(`/pgs/${pg._id}`)}`} className="font-medium text-brand hover:underline">signed-in users</Link>.</>}
    </p>
  );
}
