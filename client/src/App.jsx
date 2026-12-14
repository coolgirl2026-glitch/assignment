import { Route, Routes } from 'react-router';
import Layout from './components/layout/Layout';
import { GuestOnly, RequireAdmin } from './components/auth/RouteGuards';
import HomePage from './pages/HomePage';
import ListingsPage from './pages/ListingsPage';
import PgDetailsPage from './pages/PgDetailsPage';
import FavouritesPage from './pages/FavouritesPage';
import ComparePage from './pages/ComparePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminPgFormPage from './pages/admin/AdminPgFormPage';
import NotFoundPage from './pages/NotFoundPage';

/** URL → page. Every page renders inside <Layout> (navbar + footer). */
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="pgs" element={<ListingsPage />} />
        <Route path="pgs/:id" element={<PgDetailsPage />} />
        <Route path="favourites" element={<FavouritesPage />} />
        <Route path="compare" element={<ComparePage />} />

        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>

        {/* Admin pages: the guard redirects in the browser; the API enforces it on the server. */}
        <Route path="admin" element={<RequireAdmin />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="pgs/new" element={<AdminPgFormPage />} />
          <Route path="pgs/:id/edit" element={<AdminPgFormPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
