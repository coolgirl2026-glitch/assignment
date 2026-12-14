import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import * as favouriteService from '../services/favouriteService';
import { getErrorMessage } from '../services/api';
import { readIds, writeIds } from '../utils/storage';

/**
 * Favourites for EVERYONE, with one API for components:
 *   const { isFavourite, toggleFavourite, ids } = useFavourites();
 *
 * - Guests: ids are kept in this browser (localStorage).
 * - Logged-in users: MongoDB is the source of truth (/api/favourites).
 * - On login, any guest favourites are uploaded to the account, then the
 *   local copy is cleared. Nothing the user saved before logging in is lost.
 */
const FavouritesContext = createContext(null);
const GUEST_KEY = 'sf_guest_favourites';

export function FavouritesProvider({ children }) {
  const { user, initialising } = useAuth();
  const toast = useToast();
  const [ids, setIds] = useState(() => readIds(GUEST_KEY));
  const [syncing, setSyncing] = useState(false);
  const pending = useRef(new Set()); // ids with a request in flight (ignore double clicks)

  // Whenever the logged-in user changes, load the right list.
  useEffect(() => {
    if (initialising) return undefined;
    let cancelled = false;

    if (!user) {
      setIds(readIds(GUEST_KEY));
      return undefined;
    }

    (async () => {
      setSyncing(true);
      try {
        const guestIds = readIds(GUEST_KEY);
        if (guestIds.length) {
          // allSettled: one deleted PG (404) shouldn't stop the others syncing
          await Promise.allSettled(guestIds.map((id) => favouriteService.addFavourite(id)));
          writeIds(GUEST_KEY, []);
        }
        const { data } = await favouriteService.fetchFavourites();
        if (!cancelled) setIds(data.map((fav) => fav.pg._id));
      } catch (err) {
        if (!cancelled) toast.error(`Couldn't load your favourites: ${getErrorMessage(err)}`);
      } finally {
        if (!cancelled) setSyncing(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user, initialising, toast]);

  const toggleFavourite = useCallback(async (pg) => {
    const id = pg._id;
    if (pending.current.has(id)) return;
    const wasFavourite = ids.includes(id);
    const next = wasFavourite ? ids.filter((x) => x !== id) : [id, ...ids];

    // Optimistic update: change the heart immediately, undo if the server fails.
    setIds(next);
    if (!user) {
      writeIds(GUEST_KEY, next);
      toast.success(wasFavourite ? 'Removed from favourites' : 'Saved to favourites on this device');
      return;
    }
    pending.current.add(id);
    try {
      if (wasFavourite) await favouriteService.removeFavourite(id);
      else await favouriteService.addFavourite(id);
      toast.success(wasFavourite ? 'Removed from favourites' : 'Saved to favourites');
    } catch (err) {
      const status = err?.response?.status;
      // 404 on remove = already gone, which is what the user wanted anyway
      if (!(wasFavourite && status === 404)) {
        setIds((current) => (wasFavourite ? [id, ...current] : current.filter((x) => x !== id)));
        toast.error(getErrorMessage(err));
      }
    } finally {
      pending.current.delete(id);
    }
  }, [ids, user, toast]);

  /** Drop ids whose PG no longer exists (found while loading the favourites page). */
  const pruneMissing = useCallback((existingIds) => {
    if (user) return;
    setIds((current) => {
      const kept = current.filter((id) => existingIds.includes(id));
      if (kept.length !== current.length) writeIds(GUEST_KEY, kept);
      return kept;
    });
  }, [user]);

  const value = useMemo(() => ({
    ids,
    count: ids.length,
    syncing,
    isGuest: !user,
    isFavourite: (id) => ids.includes(id),
    toggleFavourite,
    pruneMissing,
  }), [ids, syncing, user, toggleFavourite, pruneMissing]);

  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

export const useFavourites = () => useContext(FavouritesContext);
