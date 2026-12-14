import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Logo from '../common/Logo';

export function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-start justify-center bg-surface px-4 py-12 sm:items-center">
      <div className="w-full max-w-md">
        <div className="card p-7 sm:p-9">
          <Logo />
          <h1 className="mt-7 text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}

export function Field({ id, label, error, hint, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      <input id={id} className={`input ${error ? 'border-danger focus:border-danger focus:ring-danger/10' : ''}`}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} {...inputProps} />
      {error ? <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">{error}</p>
        : hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-subtle">{hint}</p>}
    </div>
  );
}

export function PasswordField({ id, label, error, hint, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} className={`input pr-11 ${error ? 'border-danger' : ''}`}
          aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} {...inputProps} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink">
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {error ? <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">{error}</p>
        : hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-subtle">{hint}</p>}
    </div>
  );
}

export function FormAlert({ message }) {
  if (!message) return null;
  return <div role="alert" className="mb-5 rounded-xl border border-danger/20 bg-danger-50 px-4 py-3 text-sm text-danger">{message}</div>;
}
