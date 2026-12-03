import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // where to go back to after logging in (set by protected pages and "Log in to …" links); only local paths
  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/') ? location.state.from : null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(email, password);
      toast(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(from || (user.role === 'seller' ? '/seller' : '/shop'), { replace: Boolean(from) });
    } catch (err) {
      toast(err.message, { type: 'error' });
      setBusy(false);
    }
  }

  return (
    <div className="page auth">
      <form className="card form" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="muted">Log in to check out and track your orders.</p>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="btn full lg" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
        <p className="muted">No account? <Link to="/register">Create one</Link></p>
        <p className="muted small-print">Demo: seller@demo.com / customer@demo.com · password 123456</p>
      </form>
    </div>
  );
}
