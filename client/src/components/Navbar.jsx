import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CartIcon, CloseIcon, MenuIcon } from './Icons.jsx';

// Language switch is UI only for now (a full Bangla interface is planned for v1.2)
function LangPill() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'en');
  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);
  return (
    <div className="lang-pill" role="group" aria-label="Language">
      <button aria-pressed={lang === 'en'} className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
      <button aria-pressed={lang === 'bn'} className={`bn ${lang === 'bn' ? 'active' : ''}`} onClick={() => setLang('bn')}>বাংলা</button>
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // close the menu after navigating
  useEffect(() => setOpen(false), [pathname]);

  // lock page scroll and allow Escape while the full-screen menu is open
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('menu-lock');
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('menu-lock');
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function handleLogout() {
    logout();
    setOpen(false);
    toast('You are logged out');
    navigate('/');
  }

  const links = [
    ['/', 'Home'],
    ['/shop', 'Shop'],
    ['/cart', 'Cart'],
    ...(user ? [['/orders', 'My orders']] : []),
    ...(user?.role === 'seller' ? [['/seller', 'Dashboard']] : []),
  ];

  return (
    <header className={`nav ${open ? 'menu-open' : ''}`}>
      <div className="nav-inner">
        <Link to="/" className="logo" aria-label="Showroom3D home">
          Showroom<span>3D</span>
        </Link>

        <div className="nav-actions">
          <LangPill />
          <NavLink to="/cart" className="icon-btn cart-link" aria-label={`Cart, ${count} items`}>
            <CartIcon />
            {count > 0 && <span className="badge">{count}</span>}
          </NavLink>
          <button
            className="menu-btn"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="site-menu"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      <div id="site-menu" className="menu-overlay" aria-hidden={!open} inert={!open ? true : undefined}>
        <nav className="menu-links">
          {links.map(([to, label], i) => (
            <NavLink key={to} to={to} end={to === '/'} style={{ transitionDelay: open ? `${80 + i * 50}ms` : '0ms' }}>
              <small>{String(i + 1).padStart(2, '0')}</small>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="menu-foot">
          {user ? (
            <>
              <span>Logged in as <b>{user.name}</b></span>
              <button className="btn light small" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn light small">Login</Link>
              <Link to="/register" className="btn outline-light small">Create account</Link>
            </>
          )}
          <span className="menu-note">Cash on delivery · bKash · Nagad · 3-day returns</span>
        </div>
      </div>
    </header>
  );
}
