import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

/**
 * 1. Admin System Stats
 * Returns essential platform counts (no complex analytics)
 */
export const getAdminStats = async (req, res) => {
  try {
    const [[pendingProviders]] = await pool.query(
      `SELECT COUNT(*) AS count FROM provider_profiles WHERE approval_status = 'pending'`
    );
    const [[approvedProviders]] = await pool.query(
      `SELECT COUNT(*) AS count FROM provider_profiles WHERE approval_status = 'approved'`
    );
    const [[registeredCustomers]] = await pool.query(
      `SELECT COUNT(*) AS count FROM users WHERE role = 'customer'`
    );
    const [[totalCategories]] = await pool.query(
      `SELECT COUNT(*) AS count FROM service_categories`
    );
    const [[totalBookings]] = await pool.query(
      `SELECT COUNT(*) AS count FROM bookings`
    );
    const [[openReviewFlags]] = await pool.query(
      `SELECT COUNT(*) AS count FROM review_flags WHERE status = 'open'`
    ).catch(() => [[{ count: 0 }]]);

    return sendSuccess(res, 'Admin stats retrieved successfully', {
      pendingProviders: pendingProviders.count,
      approvedProviders: approvedProviders.count,
      registeredCustomers: registeredCustomers.count,
      totalCategories: totalCategories.count,
      totalBookings: totalBookings.count,
      openReviewFlags: openReviewFlags.count,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve admin stats', 500, error.message);
  }
};

/**
 * 2. View Pending Service Provider Registrations
 */
export const getPendingProviders = async (req, res) => {
  try {
    const [providers] = await pool.query(`
      SELECT
        pp.id AS profile_id,
        pp.user_id,
        u.name,
        u.email,
        u.phone,
        pp.experience_years,
        pp.hourly_rate,
        pp.city,
        pp.state,
        pp.pincode,
        pp.bio,
        pp.approval_status,
        pp.id_proof_url,
        pp.created_at AS applied_at,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') AS services_offered
      FROM provider_profiles pp
      JOIN users u ON pp.user_id = u.id
      LEFT JOIN provider_services ps ON pp.id = ps.provider_id AND ps.is_active = TRUE
      LEFT JOIN services s ON ps.service_id = s.id AND s.is_active = TRUE
      WHERE pp.approval_status = 'pending'
      GROUP BY
        pp.id, pp.user_id, u.name, u.email, u.phone, pp.experience_years,
        pp.hourly_rate, pp.city, pp.state, pp.pincode, pp.bio,
        pp.approval_status, pp.id_proof_url, pp.created_at
      ORDER BY pp.created_at DESC
    `);

    return sendSuccess(res, 'Pending providers retrieved successfully', {
      count: providers.length,
      providers,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve pending providers', 500, error.message);
  }
};

/**
 * 3. View Approved Service Providers
 */
export const getApprovedProviders = async (req, res) => {
  try {
    const [providers] = await pool.query(`
      SELECT
        pp.id AS profile_id,
        pp.user_id,
        u.name,
        u.email,
        u.phone,
        pp.experience_years,
        pp.hourly_rate,
        pp.city,
        pp.state,
        pp.is_available,
        pp.approval_status,
        pp.approved_at,
        admin_u.name AS approved_by_name,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') AS services_offered
      FROM provider_profiles pp
      JOIN users u ON pp.user_id = u.id
      LEFT JOIN users admin_u ON pp.approved_by = admin_u.id
      LEFT JOIN provider_services ps ON pp.id = ps.provider_id AND ps.is_active = TRUE
      LEFT JOIN services s ON ps.service_id = s.id AND s.is_active = TRUE
      WHERE pp.approval_status = 'approved'
      GROUP BY
        pp.id, pp.user_id, u.name, u.email, u.phone, pp.experience_years,
        pp.hourly_rate, pp.city, pp.state, pp.is_available,
        pp.approval_status, pp.approved_at, admin_u.name
      ORDER BY pp.approved_at DESC
    `);

    return sendSuccess(res, 'Approved providers retrieved successfully', {
      count: providers.length,
      providers,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve approved providers', 500, error.message);
  }
};

/**
 * 4. Approve Service Provider
 * Once approved, the provider can accept and fulfill customer bookings.
 */
export const approveProvider = async (req, res) => {
  const { id } = req.params;
  const adminId = req.user.id;

  try {
    // Look up strictly by provider_profiles.id to avoid pp.id vs user_id collision
    const [rows] = await pool.query(
      `SELECT pp.id, pp.user_id, u.name, u.email, pp.approval_status
       FROM provider_profiles pp
       JOIN users u ON pp.user_id = u.id
       WHERE pp.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Provider profile not found', 404);
    }

    const provider = rows[0];

    await pool.query(
      `UPDATE provider_profiles
       SET approval_status = 'approved',
           approved_by = ?,
           approved_at = CURRENT_TIMESTAMP,
           rejection_reason = NULL
       WHERE id = ?`,
      [adminId, provider.id]
    );

    return sendSuccess(res, `Provider "${provider.name}" approved successfully`, {
      profileId: provider.id,
      userId: provider.user_id,
      name: provider.name,
      approvalStatus: 'approved',
    });
  } catch (error) {
    return sendError(res, 'Failed to approve provider', 500, error.message);
  }
};

/**
 * 5. Reject Service Provider
 * Explains rejection reason to provider.
 */
export const rejectProvider = async (req, res) => {
  const { id } = req.params;
  const { reason = 'Application does not meet current verification requirements.' } = req.body;
  const adminId = req.user.id;

  try {
    const [rows] = await pool.query(
      `SELECT pp.id, pp.user_id, u.name, u.email
       FROM provider_profiles pp
       JOIN users u ON pp.user_id = u.id
       WHERE pp.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Provider profile not found', 404);
    }

    const provider = rows[0];

    await pool.query(
      `UPDATE provider_profiles
       SET approval_status = 'rejected',
           approved_by = ?,
           approved_at = CURRENT_TIMESTAMP,
           rejection_reason = ?
       WHERE id = ?`,
      [adminId, reason, provider.id]
    );

    return sendSuccess(res, `Provider "${provider.name}" rejected`, {
      profileId: provider.id,
      userId: provider.user_id,
      name: provider.name,
      approvalStatus: 'rejected',
      reason,
    });
  } catch (error) {
    return sendError(res, 'Failed to reject provider', 500, error.message);
  }
};

/**
 * 6. View Registered Customers
 */
export const getRegisteredCustomers = async (req, res) => {
  try {
    const [customers] = await pool.query(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.phone,
        u.is_active,
        u.created_at,
        COUNT(b.id) AS total_bookings
      FROM users u
      LEFT JOIN bookings b ON u.id = b.customer_id
      WHERE u.role = 'customer'
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    return sendSuccess(res, 'Registered customers retrieved successfully', {
      count: customers.length,
      customers,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve registered customers', 500, error.message);
  }
};

/**
 * 7. Manage Service Categories: List all categories
 */
export const getAdminCategories = async (req, res) => {
  try {
    const [categories] = await pool.query(`
      SELECT
        sc.id,
        sc.name,
        sc.slug,
        sc.description,
        sc.icon,
        sc.is_active,
        sc.created_at,
        COUNT(s.id) AS services_count
      FROM service_categories sc
      LEFT JOIN services s ON sc.id = s.category_id
      GROUP BY sc.id
      ORDER BY sc.name ASC
    `);

    return sendSuccess(res, 'Service categories retrieved successfully', {
      count: categories.length,
      categories,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve service categories', 500, error.message);
  }
};

/**
 * 8. Manage Service Categories: Create a new category
 */
export const createCategory = async (req, res) => {
  const { name, description = '', icon = 'Wrench', slug } = req.body;

  if (!name || !name.trim()) {
    return sendError(res, 'Category name is required', 400);
  }

  const generatedSlug = (slug || name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  try {
    // Check if slug or name exists
    const [exists] = await pool.query(
      `SELECT id FROM service_categories WHERE name = ? OR slug = ?`,
      [name.trim(), generatedSlug]
    );

    if (exists.length > 0) {
      return sendError(res, 'A category with this name or slug already exists', 409);
    }

    const [result] = await pool.query(
      `INSERT INTO service_categories (name, slug, description, icon, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [name.trim(), generatedSlug, description.trim(), icon.trim()]
    );

    return sendSuccess(res, 'Service category created successfully', {
      id: result.insertId,
      name: name.trim(),
      slug: generatedSlug,
      description: description.trim(),
      icon: icon.trim(),
      is_active: true,
    }, 201);
  } catch (error) {
    return sendError(res, 'Failed to create service category', 500, error.message);
  }
};

/**
 * 9. Manage Service Categories: Toggle active status
 */
export const toggleCategoryStatus = async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await pool.query(
      `SELECT id, name, is_active FROM service_categories WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Service category not found', 404);
    }

    const current = rows[0];
    const newStatus = !current.is_active;

    await pool.query(
      `UPDATE service_categories SET is_active = ? WHERE id = ?`,
      [newStatus, id]
    );

    return sendSuccess(
      res,
      `Category "${current.name}" ${newStatus ? 'activated' : 'deactivated'}`,
      { id: current.id, is_active: newStatus }
    );
  } catch (error) {
    return sendError(res, 'Failed to toggle category status', 500, error.message);
  }
};

/**
 * 10. View Basic Booking Information
 */
export const getAdminBookings = async (req, res) => {
  try {
    const [bookings] = await pool.query(`
      SELECT
        b.id,
        b.booking_reference,
        b.scheduled_date,
        b.scheduled_time,
        b.total_amount,
        b.payment_status,
        b.status,
        b.city_snapshot,
        b.problem_description,
        b.created_at,
        cust.id AS customer_id,
        cust.name AS customer_name,
        cust.email AS customer_email,
        cust.phone AS customer_phone,
        prov.id AS provider_id,
        prov.name AS provider_name,
        prov.email AS provider_email,
        prov.phone AS provider_phone,
        s.name AS service_name,
        sc.name AS category_name
      FROM bookings b
      JOIN users cust ON b.customer_id = cust.id
      LEFT JOIN users prov ON b.provider_id = prov.id
      JOIN services s ON b.service_id = s.id
      LEFT JOIN service_categories sc ON s.category_id = sc.id
      ORDER BY b.created_at DESC
    `);

    return sendSuccess(res, 'Admin bookings retrieved successfully', {
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve bookings', 500, error.message);
  }
};

/**
 * 11. View Flagged / Suspicious Reviews for Manual Admin Inspection (Step 13)
 */
export const getReviewFlags = async (req, res) => {
  try {
    const { status } = req.query;
    const validStatuses = ['open', 'reviewed', 'cleared', 'hidden'];

    let query = `
      SELECT
        rf.id,
        rf.rating_id,
        rf.rule_code,
        rf.reason,
        rf.status,
        rf.reviewed_by,
        rf.reviewed_at,
        rf.admin_note,
        rf.created_at AS flagged_at,
        r.rating,
        r.comment,
        r.created_at AS review_created_at,
        b.id AS booking_id,
        b.booking_reference,
        s.name AS service_name,
        cust.id AS customer_id,
        cust.name AS customer_name,
        cust.email AS customer_email,
        prov.id AS provider_id,
        prov.name AS provider_name,
        adm.name AS reviewed_by_name
      FROM review_flags rf
      JOIN ratings r ON r.id = rf.rating_id
      JOIN bookings b ON b.id = r.booking_id
      JOIN services s ON s.id = b.service_id
      JOIN users cust ON cust.id = r.customer_id
      JOIN users prov ON prov.id = r.provider_id
      LEFT JOIN users adm ON adm.id = rf.reviewed_by
    `;
    const params = [];

    if (status && validStatuses.includes(String(status))) {
      query += ' WHERE rf.status = ?';
      params.push(String(status));
    }

    query += `
      ORDER BY
        CASE WHEN rf.status = 'open' THEN 0 ELSE 1 END,
        rf.created_at DESC,
        rf.id DESC
    `;

    const [flags] = await pool.query(query, params);

    return sendSuccess(res, 'Flagged reviews retrieved successfully', {
      count: flags.length,
      flags,
    });
  } catch (error) {
    return sendError(res, 'Failed to retrieve flagged reviews', 500, error.message);
  }
};

/**
 * 12. Record Manual Admin Decision on a Review Flag (reviewed | cleared | hidden)
 * Note: Reviews are NEVER deleted; "hidden" only excludes the review from public display.
 */
export const decideReviewFlag = async (req, res) => {
  try {
    const flagId = Number(req.params.id);
    const { status, admin_note = '' } = req.body;
    const allowedDecisions = ['reviewed', 'cleared', 'hidden'];

    if (!allowedDecisions.includes(status)) {
      return sendError(res, 'Decision must be "reviewed", "cleared", or "hidden".', 400);
    }

    const [existing] = await pool.query(
      'SELECT id, rating_id, status FROM review_flags WHERE id = ? LIMIT 1',
      [flagId]
    );

    if (existing.length === 0) {
      return sendError(res, 'Review flag not found.', 404);
    }

    const cleanNote = String(admin_note || '').trim().slice(0, 500) || null;

    await pool.query(
      `UPDATE review_flags
       SET status = ?, reviewed_by = ?, reviewed_at = NOW(), admin_note = ?
       WHERE id = ?`,
      [status, req.user.id, cleanNote, flagId]
    );

    const [[updated]] = await pool.query(
      `SELECT rf.id, rf.rating_id, rf.rule_code, rf.status, rf.reviewed_by, rf.reviewed_at, rf.admin_note,
              u.name AS reviewed_by_name
       FROM review_flags rf
       LEFT JOIN users u ON u.id = rf.reviewed_by
       WHERE rf.id = ?`,
      [flagId]
    );

    return sendSuccess(res, `Review flag marked as "${status}".`, { flag: updated });
  } catch (error) {
    return sendError(res, 'Failed to update review flag decision', 500, error.message);
  }
};

