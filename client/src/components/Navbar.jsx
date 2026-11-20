import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CartIcon, CloseIcon, MenuIcon } from './Icons.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // close the mobile menu after navigating
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function handleLogout() {
    logout();
    toast('You are logged out');
    navigate('/');
  }

  return (
    <header className={`nav ${open ? 'menu-open' : ''}`}>
      <div className="nav-inner">
        <Link to="/" className="logo" aria-label="Showroom3D home">
          <span className="logo-cube">◆</span> Showroom<b>3D</b>
        </Link>

        <nav id="main-menu" className="nav-links">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/shop">Shop</NavLink>
          {user?.role === 'seller' && <NavLink to="/seller">Dashboard</NavLink>}
          {user && <NavLink to="/orders">My orders</NavLink>}
          <div className="nav-auth">
            {user ? (
              <>
                <span className="muted nav-user">Hi, {user.name.split(' ')[0]}</span>
                <button className="btn ghost small" onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn ghost small">Login</Link>
                <Link to="/register" className="btn small">Sign up</Link>
              </>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          <NavLink to="/cart" className="icon-btn cart-link" aria-label={`Cart, ${count} items`}>
            <CartIcon />
            {count > 0 && <span className="badge">{count}</span>}
          </NavLink>
          <button
            className="icon-btn menu-btn"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="main-menu"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>
      {open && <div className="nav-backdrop" onClick={() => setOpen(false)} />}
    </header>
  );
}
