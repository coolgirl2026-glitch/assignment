import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useToast } from './ToastContext';
import { readIds, writeIds } from '../utils/storage';

/**
 * The compare list: up to 3 PG ids, kept in this browser (it is a temporary
 * shortlist, so it doesn't need the database). Survives page refreshes.
 */
export const MAX_COMPARE = 3;
const KEY = 'sf_compare';
const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const toast = useToast();
  const [ids, setIds] = useState(() => readIds(KEY, MAX_COMPARE));

  const save = useCallback((next) => {
    setIds(next);
    writeIds(KEY, next);
  }, []);

  const toggleCompare = useCallback((pg) => {
    if (ids.includes(pg._id)) {
      save(ids.filter((id) => id !== pg._id));
      return;
    }
    if (ids.length >= MAX_COMPARE) {
      toast.error(`You can compare up to ${MAX_COMPARE} PGs. Remove one first.`);
      return;
    }
    save([...ids, pg._id]);
  }, [ids, save, toast]);

  const removeFromCompare = useCallback((id) => save(ids.filter((x) => x !== id)), [ids, save]);
  const clearCompare = useCallback(() => save([]), [save]);
  /** Remove ids whose PG was deleted. */
  const keepOnly = useCallback((existing) => {
    const kept = ids.filter((id) => existing.includes(id));
    if (kept.length !== ids.length) save(kept);
  }, [ids, save]);

  const value = useMemo(() => ({
    ids, count: ids.length, isFull: ids.length >= MAX_COMPARE,
    isComparing: (id) => ids.includes(id), toggleCompare, removeFromCompare, clearCompare, keepOnly,
  }), [ids, toggleCompare, removeFromCompare, clearCompare, keepOnly]);

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export const useCompare = () => useContext(CompareContext);
