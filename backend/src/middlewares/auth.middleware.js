import { verifyJwtToken } from '../utils/token.js';
import { sendError } from '../utils/apiResponse.js';
import pool from '../config/db.js';

export const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Authentication token required. Please sign in.', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyJwtToken(token);

    // Verify user exists, is active, and token version matches (invalidates stolen sessions after password reset)
    const [rows] = await pool.query(
      'SELECT id, name, email, phone, role, is_active, email_verified_at, token_version FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0) {
      return sendError(res, 'User account no longer exists.', 401);
    }

    const user = rows[0];
    if (!user.is_active) {
      return sendError(res, 'User account is deactivated. Please contact support.', 403);
    }

    if (decoded.tv !== undefined && Number(decoded.tv) !== Number(user.token_version || 0)) {
      return sendError(res, 'Your session has expired after a security change. Please sign in again.', 401);
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return sendError(res, 'Token has expired. Please sign in again.', 401);
    }
    return sendError(res, 'Invalid authentication token.', 401);
  }
};

export const authenticate = authenticateToken;
export default authenticateToken;

