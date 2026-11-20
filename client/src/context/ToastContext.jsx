// Small toast messages: const toast = useToast(); toast('Saved'); toast('Oops', { type: 'error' })
import { createContext, useCallback, useContext, useState } from 'react';
import { Link } from 'react-router-dom';

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (message, { type = 'success', action, duration = 3500 } = {}) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((t) => [...t.slice(-2), { id, message, type, action }]); // show at most 3
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span className="toast-icon" aria-hidden="true">{t.type === 'error' ? '!' : '✓'}</span>
            <span className="toast-msg">{t.message}</span>
            {t.action && (
              <Link to={t.action.to} className="toast-action" onClick={() => dismiss(t.id)}>
                {t.action.label}
              </Link>
            )}
            <button className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">✕</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
