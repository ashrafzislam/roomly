// Compare up to 3 products. Kept in localStorage (id, name and thumbnail for the tray); /compare loads fresh data.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useToast } from './ToastContext.jsx';
import { thumbSrc } from '../media.js';

export const MAX_COMPARE = 3;
const KEY = 'compare';
const CompareContext = createContext(null);

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((x) => x && typeof x._id === 'string').slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
};

export function CompareProvider({ children }) {
  const toast = useToast();
  const [list, setList] = useState(read);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(list)); }, [list]);

  const has = useCallback((id) => list.some((x) => x._id === id), [list]);

  const toggle = useCallback((p) => {
    if (list.some((x) => x._id === p._id)) {
      setList((l) => l.filter((x) => x._id !== p._id));
      return;
    }
    if (list.length >= MAX_COMPARE) {
      toast(`You can compare up to ${MAX_COMPARE} products. Remove one from the tray first.`, { type: 'error', duration: 5000 });
      return;
    }
    setList((l) => [...l, { _id: p._id, name: p.name, thumb: thumbSrc(p) }]);
  }, [list, toast]);

  const remove = useCallback((id) => setList((l) => l.filter((x) => x._id !== id)), []);
  const clear = useCallback(() => setList([]), []);

  return (
    <CompareContext.Provider value={{ list, has, toggle, remove, clear, full: list.length >= MAX_COMPARE }}>
      {children}
    </CompareContext.Provider>
  );
}

export const useCompare = () => useContext(CompareContext);
