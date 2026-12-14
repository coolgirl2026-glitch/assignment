import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/inter'; // self-hosted Inter font (no third-party font CDN)
import './index.css';
import App from './App';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { FavouritesProvider } from './context/FavouritesContext';
import { CompareProvider } from './context/CompareContext';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* useTransitions={false}: apply URL changes immediately. Our filter
        checkboxes read their state from the URL, and React Router's default
        (wrapping updates in startTransition) made them lag behind clicks. */}
    <BrowserRouter useTransitions={false}>
      {/* Order matters: Favourites needs Auth, and both use Toast. */}
      <ToastProvider>
        <AuthProvider>
          <FavouritesProvider>
            <CompareProvider>
              <App />
            </CompareProvider>
          </FavouritesProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
