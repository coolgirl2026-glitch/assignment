import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import Navbar from './Navbar';
import Footer from './Footer';
import { CompareBar } from '../pg/ActionButtons';

/** Shared page frame: navbar, the current page (<Outlet />), footer. */
export default function Layout() {
  const { pathname } = useLocation();

  // Start each new page at the top (but not when only filters/query change).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-float">
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {pathname !== '/compare' && !pathname.startsWith('/admin') && <CompareBar />}
    </div>
  );
}
