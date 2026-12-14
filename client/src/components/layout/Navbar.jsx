import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { ChevronDown, Heart, LayoutDashboard, LogOut, Menu, Scale, X } from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useFavourites } from '../../context/FavouritesContext';
import { useCompare } from '../../context/CompareContext';
import { useToast } from '../../context/ToastContext';

const linkClass = ({ isActive }) =>
  `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'text-ink bg-surface' : 'text-muted hover:text-ink hover:bg-surface'
  }`;

const Count = ({ n }) => (n > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-5 text-white">{n}</span> : null);

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin, initialising, logout } = useAuth();
  const { count: favCount } = useFavourites();
  const { count: compareCount } = useCompare();

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  async function handleLogout() {
    await logout();
    toast.success('You have been logged out');
    navigate('/');
  }

  const mainLinks = (
    <>
      <NavLink to="/" end className={linkClass}>Home</NavLink>
      <NavLink to="/pgs" className={linkClass}>Browse PGs</NavLink>
      <NavLink to="/compare" className={linkClass}><Scale className="size-4" aria-hidden="true" />Compare<Count n={compareCount} /></NavLink>
      <NavLink to="/favourites" className={linkClass}><Heart className="size-4" aria-hidden="true" />Favourites<Count n={favCount} /></NavLink>
      {isAdmin && <NavLink to="/admin" className={linkClass}><LayoutDashboard className="size-4" aria-hidden="true" />Admin</NavLink>}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <nav className="container-page flex h-16 items-center justify-between gap-4" aria-label="Main">
        <Logo />

        <div className="hidden items-center gap-1 lg:flex">{mainLinks}</div>

        <div className="hidden items-center gap-2 lg:flex">
          {initialising ? <span className="h-9 w-24 animate-pulse rounded-xl bg-surface" aria-hidden="true" />
            : user ? <UserMenu user={user} onLogout={handleLogout} />
              : (
                <>
                  <Link to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} className="btn-ghost">Log in</Link>
                  <Link to="/register" className="btn-primary">Sign up</Link>
                </>
              )}
        </div>

        <button type="button" className="grid size-10 place-items-center rounded-xl text-ink hover:bg-surface lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white lg:hidden">
          <div className="container-page flex flex-col gap-1 py-3">
            {mainLinks}
            <div className="mt-2 border-t border-line pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted">Signed in as <strong className="text-ink">{user.name}</strong></span>
                  <button type="button" onClick={handleLogout} className="btn-secondary"><LogOut className="size-4" aria-hidden="true" />Log out</button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-secondary">Log in</Link>
                  <Link to="/register" className="btn-primary">Sign up</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const initials = user.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-2 rounded-xl border border-line py-1.5 pl-1.5 pr-3 text-sm font-medium text-ink hover:bg-surface">
        <span className="grid size-7 place-items-center rounded-lg bg-ink text-xs font-semibold text-white">{initials}</span>
        <span className="max-w-32 truncate">{user.name.split(' ')[0]}</span>
        <ChevronDown className="size-4 text-muted" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-float">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            {user.role === 'admin' && <p className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand">Admin</p>}
          </div>
          <Link role="menuitem" to="/favourites" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-soft hover:bg-surface"><Heart className="size-4" aria-hidden="true" />Favourites</Link>
          {user.role === 'admin' && (
            <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-soft hover:bg-surface"><LayoutDashboard className="size-4" aria-hidden="true" />Admin dashboard</Link>
          )}
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onLogout(); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-ink-soft hover:bg-surface">
            <LogOut className="size-4" aria-hidden="true" />Log out
          </button>
        </div>
      )}
    </div>
  );
}
