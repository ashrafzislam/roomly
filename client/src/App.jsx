import { useEffect } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import ProductPage from './pages/ProductPage.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Orders from './pages/Orders.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/seller/Dashboard.jsx';
import ProductForm from './pages/seller/ProductForm.jsx';
import { useAuth } from './context/AuthContext.jsx';

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page center"><div className="spinner" aria-label="Loading" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const location = useLocation();

  // Start every new page at the top
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <>
      <Navbar />
      <main>
        {/* the key restarts the fade-in animation on every page change */}
        <div key={location.pathname} className="page-anim">
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Protected><Checkout /></Protected>} />
            <Route path="/orders" element={<Protected><Orders /></Protected>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/seller" element={<Protected role="seller"><Dashboard /></Protected>} />
            <Route path="/seller/new" element={<Protected role="seller"><ProductForm /></Protected>} />
            <Route path="/seller/edit/:id" element={<Protected role="seller"><ProductForm /></Protected>} />
            <Route
              path="*"
              element={
                <div className="page center">
                  <h2>Page not found</h2>
                  <Link to="/shop" className="btn">Go to the shop</Link>
                </div>
              }
            />
          </Routes>
        </div>
      </main>
      <ChatWidget />
      <footer className="footer">
        <div className="footer-inner">
          <Link to="/" className="logo"><span className="logo-cube">◆</span> Showroom<b>3D</b></Link>
          <nav>
            <Link to="/shop">Shop</Link>
            <Link to="/orders">Track order</Link>
            <Link to="/register?role=seller">Sell with us</Link>
          </nav>
          <small className="muted">bKash · Nagad · Cash on delivery · Made in Dhaka</small>
        </div>
      </footer>
    </>
  );
}
