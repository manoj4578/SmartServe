import crypto from 'crypto';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const VALID_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

let jwksCache = { keys: [], fetchedAt: 0 };
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

const fetchGoogleJwks = async (forceRefresh = false) => {
  if (!forceRefresh && jwksCache.keys.length > 0 && Date.now() - jwksCache.fetchedAt < CACHE_TTL_MS) {
    return jwksCache.keys;
  }
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) {
    throw new Error('Could not fetch Google public signing keys.');
  }
  const json = await res.json();
  if (!Array.isArray(json.keys)) {
    throw new Error('Invalid Google JWKS response.');
  }
  jwksCache = { keys: json.keys, fetchedAt: Date.now() };
  return jwksCache.keys;
};

const base64UrlDecodeJson = (segment) => {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
};

/**
 * Cryptographically verify a Google Identity Services ID token (JWT RS256).
 * Validates signature, issuer, audience (GOOGLE_CLIENT_ID), expiry, and email_verified.
 */
export const verifyGoogleIdToken = async (idToken, expectedClientId) => {
  if (!expectedClientId) {
    throw new Error('GOOGLE_NOT_CONFIGURED');
  }

  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Google ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = base64UrlDecodeJson(headerB64);
  const payload = base64UrlDecodeJson(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Google ID token algorithm.');
  }

  let keys = await fetchGoogleJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchGoogleJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error('Google signing key not found for this token.');
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigNorm = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigBuf = Buffer.from(sigNorm + '='.repeat((4 - (sigNorm.length % 4)) % 4), 'base64');

  if (!verifier.verify(publicKey, sigBuf)) {
    throw new Error('Invalid Google ID token signature.');
  }

  if (!VALID_ISSUERS.has(payload.iss)) {
    throw new Error('Invalid Google token issuer.');
  }

  if (payload.aud !== expectedClientId) {
    throw new Error('Google token audience mismatch.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || Number(payload.exp) <= nowSec) {
    throw new Error('Google ID token has expired.');
  }

  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Your Google email address is not verified.');
  }

  return {
    googleId: String(payload.sub),
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.email.split('@')[0]).trim(),
    picture: payload.picture ? String(payload.picture) : null,
  };
};
