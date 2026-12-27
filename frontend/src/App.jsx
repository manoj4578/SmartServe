import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { wakeUpBackend } from './services/api';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import ProviderProfile from './pages/ProviderProfile';
import ProviderPublicPage from './pages/ProviderPublicPage';
import ProviderDirectory from './pages/ProviderDirectory';
import ServicesDiscovery from './pages/ServicesDiscovery';
import { AboutPage, ContactPage, PrivacyPage, GuidelinesPage, SupportPage } from './pages/InfoPages';
import Bookings from './pages/Bookings';
import NewBooking from './pages/NewBooking';
import BookingDetail from './pages/BookingDetail';
import BookingChat from './pages/BookingChat';

// ── Scroll-reveal engine ────────────────────────────────────────────────────
// Observes every element with [data-reveal] and adds .revealed when it enters view.
function useScrollReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target); // fire once
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    // Observe all current + future [data-reveal] nodes via MutationObserver
    const attach = () => {
      document.querySelectorAll('[data-reveal]:not(.revealed)').forEach((el) => {
        observer.observe(el);
      });
    };

    attach();

    const mutation = new MutationObserver(attach);
    mutation.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutation.disconnect();
    };
  }, []);
}

// ── Navbar scroll-state sync ────────────────────────────────────────────────
function useNavbarScroll() {
  useEffect(() => {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    const onScroll = () => {
      if (window.scrollY > 20) {
        navbar.classList.add('navbar--scrolled');
      } else {
        navbar.classList.remove('navbar--scrolled');
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}

// ── Page fade wrapper ───────────────────────────────────────────────────────
const PageWrapper = ({ children }) => {
  const location = useLocation();
  return (
    <div key={location.pathname} className="page-transition">
      {children}
    </div>
  );
};

// ── Scroll to top (or #hash section) on navigation ─────────────────────────
function useRouteScroll() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
}

// ── Prevent copying website text (inputs & textareas remain editable) ───────
function useCopyProtection() {
  useEffect(() => {
    const isEditable = (target) => {
      if (!target || !(target instanceof Element)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const blockEvent = (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    return () => {
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
    };
  }, []);
}

// ── App shell with global effect hooks ─────────────────────────────────────
function AppShell() {
  useScrollReveal();
  useNavbarScroll();
  useRouteScroll();
  useCopyProtection();

  useEffect(() => {
    wakeUpBackend();
  }, []);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <PageWrapper>
          <Routes>
            {/* Public */}
            <Route path="/"           element={<Home />} />
            <Route path="/login"           element={<Login />} />
            <Route path="/register"        element={<Register />} />
            <Route path="/verify-email"    element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password"  element={<ResetPassword />} />
            <Route path="/about"      element={<AboutPage />} />
            <Route path="/contact"    element={<ContactPage />} />
            <Route path="/privacy"    element={<PrivacyPage />} />
            <Route path="/guidelines" element={<GuidelinesPage />} />
            <Route path="/support"    element={<SupportPage />} />

            {/* Protected — all roles */}
            <Route path="/dashboard" element={
              <ProtectedRoute><Dashboard /></ProtectedRoute>
            } />

            {/* Services Discovery & Catalog (Public) */}
            <Route path="/services"        element={<ServicesDiscovery />} />

            {/* Provider Directory & Public Profile (Public) */}
            <Route path="/providers"       element={<ProviderDirectory />} />
            <Route path="/providers/:id"   element={<ProviderPublicPage />} />

            {/* Provider Self-Management Profile (Protected) */}
            <Route path="/provider/profile" element={
              <ProtectedRoute allowedRoles={['provider']}><ProviderProfile /></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute allowedRoles={['provider']}><ProviderProfile /></ProtectedRoute>
            } />

            {/* Bookings */}
            <Route path="/bookings"        element={<ProtectedRoute><Bookings /></ProtectedRoute>} />
            <Route path="/bookings/new"    element={<ProtectedRoute allowedRoles={['customer']}><NewBooking /></ProtectedRoute>} />
            <Route path="/bookings/:id"    element={<ProtectedRoute><BookingDetail /></ProtectedRoute>} />
            <Route path="/chat/:bookingId" element={<ProtectedRoute><BookingChat /></ProtectedRoute>} />

            {/* Admin — Protected Dashboard */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>
            } />
            <Route path="/admin/*" element={
              <ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>
            } />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageWrapper>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <SocketProvider>
          <AppShell />
        </SocketProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
