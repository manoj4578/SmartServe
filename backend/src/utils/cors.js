import { env } from '../config/environment.js';

const DEV_LAN_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

const getAllowedOrigins = () =>
  String(env.clientUrl || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

/**
 * Shared CORS origin validator for Express and Socket.IO.
 * In development, allows localhost and private LAN IPv4 addresses for mobile testing.
 * In production, allows only origin(s) listed in env.clientUrl (comma-separated supported).
 */
export const isAllowedCorsOrigin = (origin) => {
  if (!origin) return true; // curl / same-origin / server-to-server
  const cleanOrigin = origin.replace(/\/$/, '');
  if (getAllowedOrigins().includes(cleanOrigin)) return true;
  if (!env.isProduction && DEV_LAN_ORIGIN_REGEX.test(cleanOrigin)) return true;
  return false;
};

export const corsOriginHandler = (origin, callback) => {
  if (isAllowedCorsOrigin(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked for origin: ${origin}`));
};
