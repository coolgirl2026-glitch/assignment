import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AuthCard, Field, FormAlert, PasswordField } from '../components/auth/AuthForm';
import { safeNext } from '../utils/navigation';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../services/api';
import { validateRegister } from '../utils/validation';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function RegisterPage() {
  useDocumentTitle('Create an account');
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateRegister(form);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      // confirmPassword is only checked here; the API accepts exactly name, email, password.
      const user = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success(`Welcome to StayFinder, ${user.name.split(' ')[0]}!`);
      navigate(next, { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err)); // e.g. 409 "An account with this email already exists"
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title="Create your account" subtitle="Save PGs and access your shortlist from any device."
      footer={<>Already have an account? <Link to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-brand hover:underline">Log in</Link></>}>
      <FormAlert message={formError} />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field id="name" label="Full name" autoComplete="name" value={form.name} onChange={update('name')} error={errors.name} maxLength={50} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} error={errors.email} />
        <PasswordField id="password" label="Password" autoComplete="new-password" value={form.password} onChange={update('password')} error={errors.password}
          hint="At least 8 characters, including a letter and a number." maxLength={72} />
        <PasswordField id="confirmPassword" label="Confirm password" autoComplete="new-password" value={form.confirmPassword} onChange={update('confirmPassword')} error={errors.confirmPassword} maxLength={72} />
        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">{submitting ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AuthCard>
  );
}
