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
import Credits from './pages/Credits.jsx';
import Wishlist from './pages/Wishlist.jsx';
import OrderConfirmation from './pages/OrderConfirmation.jsx';
import Compare from './pages/Compare.jsx';
import CompareTray from './components/CompareTray.jsx';
import { useAuth } from './context/AuthContext.jsx';

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <div className="page center"><div className="spinner" aria-label="Loading" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

const FOOTER_CATEGORIES = ['Furniture', 'Lighting', 'Home Decor', 'Kitchen & Dining', 'Plants & Planters'];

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
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/checkout" element={<Protected><Checkout /></Protected>} />
            <Route path="/orders" element={<Protected><Orders /></Protected>} />
            <Route path="/order/:id" element={<Protected><OrderConfirmation /></Protected>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/credits" element={<Credits />} />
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
      <CompareTray />
      <ChatWidget />
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-top">
            <p className="footer-cta">
              See it. <em>Rotate it.</em> Own it.
            </p>
            <Link to="/shop" className="btn light lg">Start shopping</Link>
          </div>
          <div className="footer-cols">
            <div>
              <h4>Shop</h4>
              <Link to="/shop">All products</Link>
              <Link to="/cart">Cart</Link>
              <Link to="/orders">Track my order</Link>
              <Link to="/wishlist">Wishlist</Link>
              <Link to="/compare">Compare</Link>
            </div>
            <div>
              <h4>Categories</h4>
              {FOOTER_CATEGORIES.map((c) => <Link key={c} to={`/shop?category=${encodeURIComponent(c)}`}>{c}</Link>)}
            </div>
            <div>
              <h4>Sellers</h4>
              <Link to="/register?role=seller">Sell on Roomly</Link>
              <Link to="/seller">Seller dashboard</Link>
            </div>
            <div>
              <h4>Policies</h4>
              {/* Policy pages are planned for v1.1 (see PRD) */}
              <span>Privacy policy <small>soon</small></span>
              <span>Terms of service <small>soon</small></span>
              <span>Returns &amp; refunds <small>soon</small></span>
            </div>
            <div>
              <h4>Contact</h4>
              {/* placeholder: the owner adds the shop's phone / e-mail / Facebook page here */}
              <span>Phone and e-mail: <small>coming soon</small></span>
              <span>Chat with our assistant 24/7 (bottom right)</span>
              <span>Cash on delivery · bKash · Nagad</span>
              <Link to="/credits">Photo &amp; 3D credits</Link>
            </div>
          </div>
          <p className="footer-word" aria-hidden="true">Roomly</p>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Roomly · See it in your room before you buy · <Link to="/credits">Photo &amp; 3D credits</Link></span>
            <span>
              3D models: <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a> (CC0) and{' '}
              <a href="https://github.com/KhronosGroup/glTF-Sample-Assets" target="_blank" rel="noreferrer">Khronos glTF Sample Assets</a>
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
