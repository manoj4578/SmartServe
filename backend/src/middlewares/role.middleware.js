import { sendError } from '../utils/apiResponse.js';
import pool from '../config/db.js';

/**
 * Restricts access to specified roles
 * @param  {...string} roles Allowed roles ('customer', 'provider', 'admin')
 */
export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendError(
        res,
        `Access denied. Requires one of the following roles: [${roles.join(', ')}].`,
        403
      );
    }
    next();
  };
};

/**
 * Ensures a service provider has been reviewed and approved by Admin
 */
export const ensureProviderApproved = async (req, res, next) => {
  try {
    if (req.user.role !== 'provider') {
      return next();
    }

    const [rows] = await pool.query(
      'SELECT approval_status FROM provider_profiles WHERE user_id = ?',
      [req.user.id]
    );

    if (rows.length === 0 || rows[0].approval_status !== 'approved') {
      const status = rows.length > 0 ? rows[0].approval_status : 'not_submitted';
      return sendError(
        res,
        `Your service provider profile is currently ${status}. You must be approved by an Admin before performing this action.`,
        403,
        { approvalStatus: status }
      );
    }

    next();
  } catch (error) {
    return sendError(res, 'Error verifying provider approval status.', 500, error.message);
  }
};

