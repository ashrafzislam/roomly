import { Routes, Route, Navigate } from 'react-router-dom';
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
  if (loading) return <div className="page center">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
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
          <Route path="*" element={<div className="page center"><h2>Page not found</h2></div>} />
        </Routes>
      </main>
      <ChatWidget />
      <footer className="footer">Showroom3D · Web Engineering Lab Project · Made in Dhaka</footer>
    </>
  );
}
