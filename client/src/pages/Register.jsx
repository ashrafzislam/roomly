import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: params.get('role') === 'seller' ? 'seller' : 'customer',
  });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await register(form);
      toast(`Account created. Welcome, ${user.name.split(' ')[0]}!`);
      navigate(user.role === 'seller' ? '/seller' : '/shop');
    } catch (err) {
      toast(err.message, { type: 'error' });
      setBusy(false);
    }
  }

  return (
    <div className="page auth">
      <form className="card form" onSubmit={submit}>
        <h1>Create account</h1>
        <div className="pay-options">
          {[['customer', '🛍️ I want to shop'], ['seller', '🏪 I want to sell']].map(([value, label]) => (
            <label key={value} className={`pay ${form.role === value ? 'active' : ''}`}>
              <input type="radio" name="role" value={value} checked={form.role === value} onChange={set('role')} />
              {label}
            </label>
          ))}
        </div>
        <label>Name<input required value={form.name} onChange={set('name')} /></label>
        <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
        <label>Phone<input value={form.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" /></label>
        <label>Password<input type="password" required minLength={6} value={form.password} onChange={set('password')} /></label>
        <button className="btn full lg" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
        <p className="muted">Already have an account? <Link to="/login">Login</Link></p>
      </form>
    </div>
  );
}
