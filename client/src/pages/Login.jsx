import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const user = await login(email, password);
      navigate(user.role === 'seller' ? '/seller' : '/shop');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page auth">
      <form className="card form" onSubmit={submit}>
        <h1>Welcome back</h1>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="danger">{error}</p>}
        <button className="btn full">Login</button>
        <p className="muted">No account? <Link to="/register">Create one</Link></p>
        <p className="muted small-print">Demo: seller@demo.com / customer@demo.com · password 123456</p>
      </form>
    </div>
  );
}
