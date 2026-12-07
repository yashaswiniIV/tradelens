import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

export default function Login({ onAuthChange }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    try {
      const { data } = await api.post('/api/auth/login', { email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.role);
      if (data.name) localStorage.setItem('name', data.name);
      onAuthChange?.();
      setStatus(`Logged in as ${data.name || email} (${data.role})`);
      navigate(data.role === 'admin' ? '/admin' : '/new-shipment');
    } catch (err) {
      const data = err.response?.data;
      setError(data?.message || data?.errors?.[0]?.msg || 'Login failed');
    }
  };

  return (
    <div className="card">
      <h2>Welcome back</h2>
      <p className="subtitle">Sign in to calculate shipments and ask the AI assistant.</p>
      {error && <p className="error">{error}</p>}
      {status && <p className="success">{status}</p>}
      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button type="submit">Login</button>
      </form>
      <p className="muted">
        No account yet? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}
