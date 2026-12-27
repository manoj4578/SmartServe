import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import { ShieldCheck, Clock, CheckCircle } from 'lucide-react';

export const Footer = () => (
  <footer className="footer">
    <div className="footer-container">

      {/* Brand column */}
      <div className="footer-col brand-col">
        <Logo variant="white" size="md" className="footer-logo" />
        <p className="footer-tagline" style={{ marginTop: '1rem' }}>
          Your trusted on-demand home services marketplace. Connecting
          verified professionals with homeowners for fast, reliable service.
        </p>
        <div className="trust-badges">
          <span className="trust-badge"><ShieldCheck size={13} aria-hidden="true" /> Verified Pros</span>
          <span className="trust-badge"><Clock size={13} aria-hidden="true" /> Reliable Scheduling</span>
          <span className="trust-badge"><CheckCircle size={13} aria-hidden="true" /> Admin Approved</span>
        </div>
      </div>

      {/* Services (clickable, matched to DB slugs) */}
      <div className="footer-col">
        <h4 className="footer-heading">Services</h4>
        <ul className="footer-list">
          <li><Link to="/providers?category=plumbing">Plumbing</Link></li>
          <li><Link to="/providers?category=electrical">Electrical</Link></li>
          <li><Link to="/providers?category=ac-repair">AC Repair</Link></li>
          <li><Link to="/providers?category=cleaning">Cleaning</Link></li>
          <li><Link to="/providers?category=maid">Maid</Link></li>
          <li><Link to="/providers?category=carpentry">Carpentry</Link></li>
          <li><Link to="/providers?category=appliance-repair">Appliance Repair</Link></li>
        </ul>
      </div>

      {/* Company */}
      <div className="footer-col">
        <h4 className="footer-heading">Company</h4>
        <ul className="footer-list">
          <li><Link to="/about">About SmartServe</Link></li>
          <li><Link to="/#how-it-works">How It Works</Link></li>
          <li><Link to="/contact">Contact Us</Link></li>
          <li><Link to="/privacy">Privacy Policy</Link></li>
        </ul>
      </div>

      {/* For Providers */}
      <div className="footer-col">
        <h4 className="footer-heading">For Providers</h4>
        <ul className="footer-list">
          <li><Link to="/register?role=provider">Apply as Provider</Link></li>
          <li><Link to="/login">Provider Login</Link></li>
          <li><Link to="/guidelines">Service Guidelines</Link></li>
          <li><Link to="/support">Support</Link></li>
        </ul>
      </div>

    </div>

    <div className="footer-bottom">
      <p>&copy; {new Date().getFullYear()} SmartServe. All rights reserved</p>
      <p className="footer-credit">
        Built by <span>Manoj Gangwar</span>
      </p>
    </div>
  </footer>
);

export default Footer;
