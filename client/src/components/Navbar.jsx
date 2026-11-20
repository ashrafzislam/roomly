import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <header className="nav">
      <Link to="/" className="logo">
        <span className="logo-cube">◆</span> Showroom<b>3D</b>
      </Link>
      <nav>
        <NavLink to="/shop">Shop</NavLink>
        {user?.role === 'seller' && <NavLink to="/seller">Dashboard</NavLink>}
        {user && <NavLink to="/orders">My Orders</NavLink>}
        <NavLink to="/cart" className="cart-link">
          Cart {count > 0 && <span className="badge">{count}</span>}
        </NavLink>
        {user ? (
          <button
            className="btn ghost small"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            Logout ({user.name.split(' ')[0]})
          </button>
        ) : (
          <Link to="/login" className="btn small">Login</Link>
        )}
      </nav>
    </header>
  );
}
