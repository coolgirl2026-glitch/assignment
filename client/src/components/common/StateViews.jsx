import { RefreshCw, SearchX, TriangleAlert } from 'lucide-react';
import { getErrorMessage } from '../../services/api';

export function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-brand" aria-hidden="true" />
      {label}…
    </div>
  );
}

export function EmptyState({ title, description, action, icon: Icon = SearchX }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-full bg-white text-muted shadow-card">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong', action }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-2xl border border-danger/20 bg-danger-50 px-6 py-12 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-full bg-white text-danger shadow-card">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-muted">{getErrorMessage(error)}</p>
      {(onRetry || action) && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-secondary">
              <RefreshCw className="size-4" aria-hidden="true" /> Try again
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
