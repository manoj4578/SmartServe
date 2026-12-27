import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from './Logo';
import {
  User, LogOut, LayoutDashboard, Shield, Briefcase, Home, Menu, X,
} from 'lucide-react';

export const Navbar = () => {
  const { user, isAuthenticated, role, logout } = useAuth();
  const navigate     = useNavigate();
  const location     = useLocation();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
    setOpen(false);
  };

  const isActive = (path) => location.pathname === path;

  const RoleIcon =
    role === 'admin'    ? Shield    :
    role === 'provider' ? Briefcase : Home;

  const badgeClass =
    role === 'admin'    ? 'badge-admin'    :
    role === 'provider' ? 'badge-provider' : 'badge-customer';

  return (
    <header className="navbar">
      <div className="navbar-container">

        {/* Brand Logo */}
        <Logo size="md" />

        {/* Desktop nav */}
        <nav className="navbar-links" aria-label="Main navigation">
          <Link
            to="/"
            className={`nav-link${isActive('/') ? ' nav-link--active' : ''}`}
          >
            Home
          </Link>

          <Link
            to="/services"
            className={`nav-link${isActive('/services') ? ' nav-link--active' : ''}`}
          >
            Services
          </Link>

          <Link
            to="/providers"
            className={`nav-link${isActive('/providers') ? ' nav-link--active' : ''}`}
          >
            Find Providers
          </Link>

          {isAuthenticated ? (
            <div className="nav-user-group">
              <span className={`badge-role ${badgeClass}`} aria-label={`Logged in as ${role}`}>
                <RoleIcon size={12} aria-hidden="true" />
                {role?.toUpperCase()}
              </span>

              {role === 'admin' && (
                <Link
                  to="/admin"
                  className={`nav-btn btn-primary${isActive('/admin') ? ' nav-btn--active' : ''}`}
                >
                  <Shield size={15} aria-hidden="true" />
                  <span>Admin Panel</span>
                </Link>
              )}

              {role === 'provider' && (
                <Link
                  to="/provider/profile"
                  className={`nav-btn btn-secondary${isActive('/provider/profile') ? ' nav-btn--active' : ''}`}
                >
                  <Briefcase size={15} aria-hidden="true" />
                  <span>My Profile</span>
                </Link>
              )}

              {(role === 'customer' || role === 'provider') && (
                <Link
                  to="/bookings"
                  className={`nav-btn btn-secondary${isActive('/bookings') ? ' nav-btn--active' : ''}`}
                >
                  <span>Bookings</span>
                </Link>
              )}

              <Link
                to="/dashboard"
                className={`nav-btn btn-secondary${isActive('/dashboard') ? ' nav-btn--active' : ''}`}
              >
                <LayoutDashboard size={15} aria-hidden="true" />
                <span>Dashboard</span>
              </Link>

              <button
                onClick={handleLogout}
                className="nav-btn btn-outline"
                aria-label="Log out"
              >
                <LogOut size={15} aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="nav-auth-group">
              <Link to="/login" className="nav-btn btn-outline">
                <User size={15} aria-hidden="true" />
                <span>Login</span>
              </Link>
              <Link to="/register" className="nav-btn btn-primary">
                <span>Register</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile hamburger */}
        <button
          className="navbar-hamburger"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="navbar-mobile-drawer" role="navigation" aria-label="Mobile navigation">
          <Link to="/" className="mobile-nav-link" onClick={() => setOpen(false)}>
            <Home size={16} aria-hidden="true" /> Home
          </Link>
          <Link to="/services" className="mobile-nav-link" onClick={() => setOpen(false)}>
            Services
          </Link>
          <Link to="/providers" className="mobile-nav-link" onClick={() => setOpen(false)}>
            Find Providers
          </Link>
          {isAuthenticated ? (
            <>
              <span className={`badge-role ${badgeClass}`} style={{ alignSelf: 'flex-start', margin: '0.25rem 0.85rem' }}>
                <RoleIcon size={12} aria-hidden="true" />
                {role?.toUpperCase()}
              </span>
              {role === 'admin' && (
                <Link to="/admin" className="mobile-nav-link" onClick={() => setOpen(false)} style={{ color: '#d97706', fontWeight: 600 }}>
                  <Shield size={16} aria-hidden="true" /> Admin Panel
                </Link>
              )}
              {role === 'provider' && (
                <Link to="/provider/profile" className="mobile-nav-link" onClick={() => setOpen(false)}>
                  <Briefcase size={16} aria-hidden="true" /> My Profile
                </Link>
              )}
              {(role === 'customer' || role === 'provider') && (
                <Link to="/bookings" className="mobile-nav-link" onClick={() => setOpen(false)}>
                  Bookings
                </Link>
              )}
              <Link to="/dashboard" className="mobile-nav-link" onClick={() => setOpen(false)}>
                <LayoutDashboard size={16} aria-hidden="true" /> Dashboard
              </Link>
              <button className="mobile-nav-link mobile-nav-logout" onClick={handleLogout}>
                <LogOut size={16} aria-hidden="true" /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login"    className="mobile-nav-link" onClick={() => setOpen(false)}>
                <User size={16} aria-hidden="true" /> Login
              </Link>
              <Link to="/register" className="mobile-nav-link" onClick={() => setOpen(false)}>
                Register
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
