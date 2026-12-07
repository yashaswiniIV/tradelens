import { useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import NewShipment from './pages/NewShipment';
import MyShipments from './pages/MyShipments';
import Admin from './pages/Admin';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [role, setRole] = useState(() => localStorage.getItem('role'));

  const syncAuth = () => {
    setToken(localStorage.getItem('token'));
    setRole(localStorage.getItem('role'));
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('name');
    syncAuth();
  };

  const UserRoute = ({ children }) =>
    token && role !== 'admin' ? children : <Navigate to={token ? '/admin' : '/login'} replace />;
  const AdminRoute = ({ children }) =>
    token && role === 'admin' ? children : <Navigate to={token ? '/new-shipment' : '/login'} replace />;
  const defaultRoute = token ? (role === 'admin' ? '/admin' : '/new-shipment') : '/login';

  return (
    <BrowserRouter>
      <div className="container">
        <header className="nav">
          <div className="brand">
            <span className="brand-dot" />
            <span>TradeLens</span>
          </div>
          <nav>
            {token ? (
              <>
                {role === 'admin' ? (
                  <NavLink to="/admin">Admin</NavLink>
                ) : (
                  <>
                    <NavLink to="/new-shipment">New Shipment</NavLink>
                    <NavLink to="/shipments">My Shipments</NavLink>
                  </>
                )}
                <span className="badge">{role}</span>
                <button type="button" className="link-btn" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Login</NavLink>
                <NavLink to="/register">Register</NavLink>
              </>
            )}
          </nav>
        </header>

        <Routes>
          <Route path="/login" element={<Login onAuthChange={syncAuth} />} />
          <Route path="/register" element={<Register />} />
          <Route path="/new-shipment" element={<UserRoute><NewShipment /></UserRoute>} />
          <Route path="/shipments" element={<UserRoute><MyShipments /></UserRoute>} />
          <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
