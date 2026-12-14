import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, Spinner } from '../common/StateViews';
import { safeNext } from '../../utils/navigation';

/**
 * These guards only improve the experience (redirect instead of showing a
 * broken page). The REAL protection is on the server: admin APIs return
 * 401/403 no matter what the browser shows.
 */
export function RequireAdmin() {
  const { user, initialising, isAdmin } = useAuth();
  const location = useLocation();

  if (initialising) return <Spinner label="Checking your session" />;
  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (!isAdmin) {
    return (
      <div className="container-page py-20">
        <EmptyState icon={ShieldAlert} title="Admins only"
          description="Your account doesn't have access to the admin area."
          action={<Link to="/" className="btn-primary">Go to home page</Link>} />
      </div>
    );
  }
  return <Outlet />;
}

/** Login/register pages: if already logged in, go where the user was heading. */
export function GuestOnly() {
  const { user, initialising } = useAuth();
  const location = useLocation();
  if (initialising) return <Spinner label="Checking your session" />;
  if (user) return <Navigate to={safeNext(new URLSearchParams(location.search).get('next'))} replace />;
  return <Outlet />;
}

