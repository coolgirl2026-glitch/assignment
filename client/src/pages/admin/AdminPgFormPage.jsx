import { cloneElement, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, FlaskConical, Plus, Trash2 } from 'lucide-react';
import ImageWithFallback from '../../components/common/ImageWithFallback';
import { EmptyState, ErrorState, Spinner } from '../../components/common/StateViews';
import { useToast } from '../../context/ToastContext';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { getErrorMessage, getFieldErrors, getStatus } from '../../services/api';
import * as adminService from '../../services/adminService';
import { fetchPg } from '../../services/pgService';
import { FACILITIES, GENDER_LABELS, LOCALITIES, SHARING_TYPES } from '../../utils/constants';

const EMPTY = {
  name: '', description: '', locality: '', address: '', monthlyRent: '', deposit: '', sharingType: '',
  genderPreference: 'any', foodAvailability: false, availability: true, facilities: [], images: [''],
  houseRules: [''], contact: { name: '', phone: '', email: '' }, showContact: false,
  source: 'admin-entered', verificationStatus: 'unverified',
};

/** API listing → form state (numbers become strings for <input>s). */
function toForm(pg) {
  return {
    ...EMPTY,
    ...pg,
    monthlyRent: String(pg.monthlyRent ?? ''),
    deposit: String(pg.deposit ?? ''),
    images: pg.images?.length ? pg.images : [''],
    houseRules: pg.houseRules?.length ? pg.houseRules : [''],
    contact: { ...EMPTY.contact, ...(pg.contact || {}) },
  };
}

/** Form state → API body. Only fields the API accepts; empty rows removed. */
function toPayload(form, isEdit) {
  const contact = Object.fromEntries(Object.entries(form.contact).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
  const body = {
    name: form.name.trim(),
    description: form.description.trim(),
    locality: form.locality,
    address: form.address.trim(),
    monthlyRent: Number(form.monthlyRent),
    deposit: Number(form.deposit),
    sharingType: form.sharingType,
    genderPreference: form.genderPreference,
    foodAvailability: form.foodAvailability,
    availability: form.availability,
    facilities: form.facilities,
    images: form.images.map((s) => s.trim()).filter(Boolean),
    houseRules: form.houseRules.map((s) => s.trim()).filter(Boolean),
    contact,
    showContact: form.showContact,
    verificationStatus: form.verificationStatus,
  };
  if (!isEdit) body.source = form.source; // source can't change after creation
  return body;
}

const isWhole = (v) => /^\d+$/.test(String(v));
function validate(form) {
  const e = {};
  if (form.name.trim().length < 3 || form.name.trim().length > 100) e.name = 'Name must be 3–100 characters';
  if (form.description.trim().length < 20) e.description = 'Description must be at least 20 characters';
  if (!form.locality) e.locality = 'Choose a locality';
  if (form.address.trim().length < 5) e.address = 'Address must be at least 5 characters';
  if (!isWhole(form.monthlyRent) || +form.monthlyRent < 1000 || +form.monthlyRent > 100000) e.monthlyRent = 'Enter a whole number between 1,000 and 1,00,000';
  if (!isWhole(form.deposit) || +form.deposit > 500000) e.deposit = 'Enter a whole number between 0 and 5,00,000';
  if (!form.sharingType) e.sharingType = 'Choose a sharing type';
  form.images.forEach((url, i) => {
    if (url.trim() && !/^https:\/\/[^\s]+\.[^\s]+/.test(url.trim())) e[`images[${i}]`] = 'Must be a valid https:// URL';
  });
  if (form.contact.phone.trim() && !/^(\+91[\s-]?)?[6-9]\d{9}$/.test(form.contact.phone.trim())) e['contact.phone'] = 'Enter a valid 10-digit Indian mobile number';
  if (form.contact.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact.email.trim())) e['contact.email'] = 'Enter a valid email';
  if (form.source === 'demo' && form.verificationStatus === 'verified') e.verificationStatus = 'Demo listings cannot be verified';
  return e;
}

export default function AdminPgFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit listing' : 'Add listing');

  const existing = useApi((signal) => (isEdit ? fetchPg(id, { signal }) : Promise.resolve({ data: null })), [id]);

  if (isEdit && existing.loading) return <Spinner label="Loading listing" />;
  if (isEdit && existing.error) {
    const missing = [400, 404].includes(getStatus(existing.error));
    return (
      <div className="container-page py-12">
        {missing
          ? <EmptyState title="Listing not found" action={<Link to="/admin" className="btn-primary">Back to dashboard</Link>} />
          : <ErrorState error={existing.error} onRetry={existing.retry} />}
      </div>
    );
  }
  return <PgForm key={id || 'new'} initial={isEdit ? toForm(existing.data) : EMPTY} id={id} />;
}

function PgForm({ initial, id }) {
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const isDemo = form.source === 'demo';

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const bind = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) });
  const setListItem = (key, index, value) => set(key, form[key].map((v, i) => (i === index ? value : v)));

  // Scroll to the first error after a failed submit
  useEffect(() => {
    if (Object.keys(errors).length) document.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(form);
    setErrors(clientErrors);
    setFormError(Object.keys(clientErrors).length ? 'Please fix the highlighted fields.' : '');
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    try {
      const body = toPayload(form, isEdit);
      const saved = isEdit ? await adminService.updatePg(id, body) : await adminService.createPg(body);
      toast.success(isEdit ? 'Listing updated' : 'Listing created');
      navigate(`/pgs/${saved._id}`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="container-page max-w-4xl py-8 sm:py-10">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to dashboard
      </Link>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{isEdit ? 'Edit listing' : 'Add a PG listing'}</h1>

      {isDemo && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-warn-50 px-4 py-3 text-sm text-warn">
          <FlaskConical className="size-4" aria-hidden="true" /> This is a demo listing. It can be edited but never marked as verified.
        </p>
      )}

      {formError && <div role="alert" className="mt-6 rounded-xl border border-danger/20 bg-danger-50 px-4 py-3 text-sm text-danger">{formError}</div>}

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-8">
        <Card title="Basic details">
          <FormField label="PG name" error={errors.name} className="sm:col-span-2">
            <input {...bind('name')} maxLength={100} className="input" />
          </FormField>
          <FormField label="Description" error={errors.description} className="sm:col-span-2" hint="At least 20 characters.">
            <textarea {...bind('description')} rows={5} maxLength={2000} className="input resize-y" />
          </FormField>
          <FormField label="Locality" error={errors.locality}>
            <select {...bind('locality')} className="input">
              <option value="">Choose a locality</option>
              {LOCALITIES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </FormField>
          <FormField label="Full address" error={errors.address}>
            <input {...bind('address')} maxLength={300} className="input" />
          </FormField>
        </Card>

        <Card title="Pricing & rooms">
          <FormField label="Monthly rent (₹)" error={errors.monthlyRent}>
            <input {...bind('monthlyRent')} inputMode="numeric" className="input" />
          </FormField>
          <FormField label="Deposit (₹)" error={errors.deposit}>
            <input {...bind('deposit')} inputMode="numeric" className="input" />
          </FormField>
          <FormField label="Sharing type" error={errors.sharingType}>
            <select {...bind('sharingType')} className="input">
              <option value="">Choose sharing</option>
              {SHARING_TYPES.map((s) => <option key={s.value} value={s.value}>{s.long}</option>)}
            </select>
          </FormField>
          <FormField label="For" error={errors.genderPreference}>
            <select {...bind('genderPreference')} className="input">
              {Object.entries(GENDER_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </FormField>
          <Toggle label="Food included" checked={form.foodAvailability} onChange={(v) => set('foodAvailability', v)} />
          <Toggle label="Rooms currently available" checked={form.availability} onChange={(v) => set('availability', v)} />
        </Card>

        <Card title="Facilities">
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-3">
            {FACILITIES.map((f) => (
              <label key={f.value} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-ink-soft">
                <input type="checkbox" className="size-4 accent-brand" checked={form.facilities.includes(f.value)}
                  onChange={(e) => set('facilities', e.target.checked ? [...form.facilities, f.value] : form.facilities.filter((x) => x !== f.value))} />
                {f.label}
              </label>
            ))}
          </div>
        </Card>

        <Card title="Photos" subtitle="Paste up to 10 image URLs (must start with https://).">
          <div className="space-y-3 sm:col-span-2">
            {form.images.map((url, i) => (
              <div key={i} className="flex items-start gap-3">
                <ImageWithFallback src={url.trim().startsWith('https://') ? url.trim() : ''} alt="" className="h-12 w-16 shrink-0 rounded-lg" />
                <div className="flex-1">
                  <input value={url} onChange={(e) => setListItem('images', i, e.target.value)} placeholder="https://…" aria-label={`Image URL ${i + 1}`}
                    aria-invalid={Boolean(errors[`images[${i}]`])} className={`input ${errors[`images[${i}]`] ? 'border-danger' : ''}`} />
                  {errors[`images[${i}]`] && <p className="mt-1 text-xs font-medium text-danger">{errors[`images[${i}]`]}</p>}
                </div>
                <RemoveButton label={`Remove image ${i + 1}`} onClick={() => set('images', form.images.length > 1 ? form.images.filter((_, j) => j !== i) : [''])} />
              </div>
            ))}
            {form.images.length < 10 && <AddButton onClick={() => set('images', [...form.images, ''])}>Add image URL</AddButton>}
          </div>
        </Card>

        <Card title="House rules">
          <div className="space-y-3 sm:col-span-2">
            {form.houseRules.map((rule, i) => (
              <div key={i} className="flex items-center gap-3">
                <input value={rule} onChange={(e) => setListItem('houseRules', i, e.target.value)} maxLength={200} placeholder="e.g. Gate closes at 10:30 PM"
                  aria-label={`House rule ${i + 1}`} className="input" />
                <RemoveButton label={`Remove rule ${i + 1}`} onClick={() => set('houseRules', form.houseRules.length > 1 ? form.houseRules.filter((_, j) => j !== i) : [''])} />
              </div>
            ))}
            {form.houseRules.length < 20 && <AddButton onClick={() => set('houseRules', [...form.houseRules, ''])}>Add rule</AddButton>}
          </div>
        </Card>

        <Card title="Contact" subtitle="Visible only to signed-in users, and only if you allow it below.">
          <FormField label="Contact name" error={errors['contact.name']}>
            <input value={form.contact.name} onChange={(e) => set('contact', { ...form.contact, name: e.target.value })} maxLength={100} className="input" />
          </FormField>
          <FormField label="Phone" error={errors['contact.phone']}>
            <input value={form.contact.phone} onChange={(e) => set('contact', { ...form.contact, phone: e.target.value })} inputMode="tel" placeholder="98765 43210" className="input" />
          </FormField>
          <FormField label="Email" error={errors['contact.email']}>
            <input value={form.contact.email} onChange={(e) => set('contact', { ...form.contact, email: e.target.value })} type="email" className="input" />
          </FormField>
          <Toggle label="Show contact details to signed-in users" checked={form.showContact} onChange={(v) => set('showContact', v)} />
        </Card>

        <Card title="Source & verification">
          <FormField label="Source" error={errors.source} hint={isEdit ? "A listing's source can't be changed." : undefined}>
            <select {...bind('source')} disabled={isEdit} className="input disabled:bg-surface disabled:text-muted">
              {isEdit && isDemo && <option value="demo">Demo</option>}
              <option value="admin-entered">Admin entered</option>
              <option value="owner-submitted">Owner submitted</option>
              {isEdit && form.source === 'imported' && <option value="imported">Imported</option>}
            </select>
          </FormField>
          <FormField label="Verification status" error={errors.verificationStatus}>
            <select {...bind('verificationStatus')} className="input">
              <option value="unverified">Unverified</option>
              <option value="pending">Pending</option>
              <option value="verified" disabled={isDemo}>Verified{isDemo ? ' (not for demo)' : ''}</option>
              <option value="rejected">Rejected</option>
            </select>
          </FormField>
        </Card>

        <div className="flex justify-end gap-3 border-t border-line pt-6">
          <Link to="/admin" className="btn-secondary">Cancel</Link>
          <button type="submit" disabled={saving} className="btn-primary px-6">{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create listing'}</button>
        </div>
      </form>
    </div>
  );
}

function Card({ title, subtitle, children }) {
  return (
    <fieldset className="card p-6">
      <legend className="sr-only">{title}</legend>
      <h2 className="text-base font-semibold text-ink" aria-hidden="true">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** Wraps an input with a label and error. Adds aria-invalid to the child automatically. */
function FormField({ label, error, hint, className = '', children }) {
  const child = cloneElement(children, {
    'aria-invalid': Boolean(error),
    className: `${children.props.className} ${error ? 'border-danger' : ''}`,
  });
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {child}
      {error ? <span className="mt-1.5 block text-xs font-medium text-danger">{error}</span> : hint && <span className="mt-1.5 block text-xs text-subtle">{hint}</span>}
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-line px-4 py-3 text-sm font-medium text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-brand" />
      {label}
    </label>
  );
}

const RemoveButton = ({ label, onClick }) => (
  <button type="button" onClick={onClick} aria-label={label} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-danger-50 hover:text-danger">
    <Trash2 className="size-4" aria-hidden="true" />
  </button>
);
const AddButton = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
    <Plus className="size-4" aria-hidden="true" /> {children}
  </button>
);
