// Wishlist: saved product ids.
// Guests: localStorage ("wishlist"). Logged in: stored on the server; whatever a guest saved is merged into the
// account right after login, then the local copy is cleared.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const KEY = 'wishlist';
const WishlistContext = createContext(null);

const readLocal = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : [];
  } catch {
    return [];
  }
};

export function WishlistProvider({ children }) {
  const { user, loading } = useAuth();
  const toast = useToast();
  const [ids, setIds] = useState(readLocal);
  const userId = user?.id;
  const synced = useRef(null);

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      synced.current = null;
      setIds(readLocal());
      return;
    }
    if (synced.current === userId) return;
    synced.current = userId;
    const local = readLocal();
    const merge = local.length
      ? api('/wishlist', { method: 'POST', body: { productIds: local } }).catch(() => null)
      : Promise.resolve(null);
    merge
      .then(() => api('/wishlist'))
      .then((r) => {
        setIds(r.ids);
        if (local.length) localStorage.removeItem(KEY); // now saved in the account
      })
      .catch(() => {});
  }, [userId, loading]);

  // guests: keep localStorage in step (also across tabs)
  useEffect(() => {
    if (!userId) localStorage.setItem(KEY, JSON.stringify(ids));
  }, [ids, userId]);

  const has = useCallback((id) => ids.includes(id), [ids]);

  const toggle = useCallback(async (product) => {
    const id = product._id;
    const adding = !ids.includes(id);
    setIds((prev) => (adding ? [...prev, id] : prev.filter((x) => x !== id))); // optimistic
    if (!userId) {
      toast(adding ? 'Saved to your wishlist' : 'Removed from your wishlist', adding ? { action: { label: 'View', to: '/wishlist' } } : undefined);
      return;
    }
    try {
      const r = adding
        ? await api('/wishlist', { method: 'POST', body: { productId: id } })
        : await api(`/wishlist/${id}`, { method: 'DELETE' });
      setIds(r.ids);
      toast(adding ? 'Saved to your wishlist' : 'Removed from your wishlist', adding ? { action: { label: 'View', to: '/wishlist' } } : undefined);
    } catch (e) {
      setIds((prev) => (adding ? prev.filter((x) => x !== id) : [...prev, id])); // undo
      toast(e.message, { type: 'error' });
    }
  }, [ids, userId, toast]);

  return (
    <WishlistContext.Provider value={{ ids, has, toggle, count: ids.length }}>
      {children}
    </WishlistContext.Provider>
  );
}

export const useWishlist = () => useContext(WishlistContext);
