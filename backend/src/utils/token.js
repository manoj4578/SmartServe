import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';

/**
 * Generate signed JWT token
 * @param {Object} payload { id, email, role }
 */
export const generateToken = (payload) => {
  return jwt.sign(payload, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });
};

/**
 * Verify JWT token
 * @param {string} token
 */
export const verifyJwtToken = (token) => {
  return jwt.verify(token, env.jwt.secret);
};

