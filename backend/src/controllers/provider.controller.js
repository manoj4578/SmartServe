import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// ─────────────────────────────────────────────────────────────────────────────
// 1. GET own provider profile with services
// ─────────────────────────────────────────────────────────────────────────────
export async function getMyProfile(req, res) {
  try {
    const userId = req.user.id;

    // Fetch provider profile joined with user info
    const [profiles] = await pool.query(
      `SELECT pp.*, u.name, u.email, u.phone, u.role
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       WHERE pp.user_id = ?`,
      [userId]
    );

    if (!profiles.length) {
      return sendError(res, 'Provider profile not found. Please create one.', 404);
    }

    // Fetch services offered by this provider using provider_profiles.id
    const providerProfileId = profiles[0].id;
    const [services] = await pool.query(
      `SELECT ps.id AS provider_service_id,
              s.id AS service_id, s.name AS service_name, s.description AS service_description,
              sc.id AS category_id, sc.name AS category_name, sc.slug AS category_slug
       FROM provider_services ps
       JOIN services s ON s.id = ps.service_id
       JOIN service_categories sc ON sc.id = s.category_id
       WHERE ps.provider_id = ?`,
      [providerProfileId]
    );

    return sendSuccess(res, 'Profile fetched successfully', {
      profile: profiles[0],
      services,
    });
  } catch (err) {
    console.error('getMyProfile error:', err);
    return sendError(res, 'Failed to fetch profile', 500);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. POST/PUT upsert provider profile
// ─────────────────────────────────────────────────────────────────────────────
export async function createOrUpdateProfile(req, res) {
  try {
    const userId = req.user.id;
    const {
      bio,
      experience_years,
      hourly_rate,
      city,
      state,
      pincode,
      is_available,
      availability_note,
    } = req.body;

    // Check if profile already exists
    const [existing] = await pool.query(
      'SELECT id FROM provider_profiles WHERE user_id = ?',
      [userId]
    );

    if (existing.length) {
      // UPDATE existing profile
      await pool.query(
        `UPDATE provider_profiles SET
           bio = COALESCE(?, bio),
           experience_years = COALESCE(?, experience_years),
           hourly_rate = COALESCE(?, hourly_rate),
           city = COALESCE(?, city),
           state = COALESCE(?, state),
           pincode = COALESCE(?, pincode),
           is_available = COALESCE(?, is_available),
           availability_note = COALESCE(?, availability_note),
           updated_at = NOW()
         WHERE user_id = ?`,
        [
          bio ?? null,
          experience_years ?? null,
          hourly_rate ?? null,
          city ?? null,
          state ?? null,
          pincode ?? null,
          is_available ?? null,
          availability_note ?? null,
          userId,
        ]
      );
    } else {
      // INSERT new profile (approval_status defaults to 'pending' in DB)
      await pool.query(
        `INSERT INTO provider_profiles
           (user_id, bio, experience_years, hourly_rate, city, state, pincode, is_available, availability_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          bio ?? null,
          experience_years ?? null,
          hourly_rate ?? null,
          city ?? null,
          state ?? null,
          pincode ?? null,
          is_available ?? true,
          availability_note ?? null,
        ]
      );
    }

    // Return the updated/created profile
    const [rows] = await pool.query(
      `SELECT pp.*, u.name, u.email, u.phone
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       WHERE pp.user_id = ?`,
      [userId]
    );

    return sendSuccess(
      res,
      existing.length ? 'Profile updated successfully' : 'Profile created successfully',
      { profile: rows[0] }
    );
  } catch (err) {
    console.error('createOrUpdateProfile error:', err);
    return sendError(res, 'Failed to save profile', 500);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PUT update provider's offered services
// ─────────────────────────────────────────────────────────────────────────────
export async function updateMyServices(req, res) {
  const connection = await pool.getConnection();
  try {
    const userId = req.user.id;
    const { serviceIds } = req.body;

    if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
      return sendError(res, 'serviceIds must be a non-empty array', 400);
    }

    // Deduplicate and normalize to positive integers
    const uniqueIds = [...new Set(serviceIds.map((id) => Number(id)))];
    if (uniqueIds.some((id) => !Number.isInteger(id) || id < 1)) {
      return sendError(res, 'All serviceIds must be positive integers', 400);
    }

    await connection.beginTransaction();

    // Ensure provider profile exists
    const [profiles] = await connection.query(
      'SELECT id FROM provider_profiles WHERE user_id = ?',
      [userId]
    );
    let providerProfileId;
    if (!profiles.length) {
      const [insertRes] = await connection.query(
        'INSERT INTO provider_profiles (user_id, city) VALUES (?, ?)',
        [userId, 'Not Specified']
      );
      providerProfileId = insertRes.insertId;
    } else {
      providerProfileId = profiles[0].id;
    }

    // Validate each serviceId exists and is active
    const [validServices] = await connection.query(
      `SELECT s.id
       FROM services s
       JOIN service_categories sc ON sc.id = s.category_id
       WHERE s.id IN (?) AND s.is_active = TRUE AND sc.is_active = TRUE`,
      [uniqueIds]
    );

    if (validServices.length !== uniqueIds.length) {
      await connection.rollback();
      const validSet = new Set(validServices.map((s) => s.id));
      const invalid = uniqueIds.filter((id) => !validSet.has(id));
      return sendError(res, `Invalid or inactive service IDs: ${invalid.join(', ')}`, 400);
    }

    // Replace existing services atomically inside the transaction
    await connection.query('DELETE FROM provider_services WHERE provider_id = ?', [providerProfileId]);

    const insertValues = uniqueIds.map((sid) => [providerProfileId, sid]);
    await connection.query(
      'INSERT INTO provider_services (provider_id, service_id) VALUES ?',
      [insertValues]
    );

    await connection.commit();
    return sendSuccess(res, 'Services updated successfully', { added: uniqueIds.length });
  } catch (err) {
    await connection.rollback();
    console.error('updateMyServices error:', err);
    return sendError(res, 'Failed to update services', 500);
  } finally {
    connection.release();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. GET /providers/:id — public profile (no private contact info exposed)
// ─────────────────────────────────────────────────────────────────────────────
export async function getProviderPublicProfile(req, res) {
  try {
    const { id } = req.params;

    // Fetch approved & active provider profile by users.id (avoids pp.id vs user_id collision)
    // Uses scalar subqueries to avoid join fan-out on ratings / bookings counts
    const [profiles] = await pool.query(
      `SELECT pp.id, pp.user_id, pp.bio, pp.avatar_url, pp.experience_years, pp.hourly_rate,
              pp.city, pp.state, pp.is_available, pp.availability_note,
              pp.approval_status, pp.created_at,
              u.name,
              (SELECT ROUND(AVG(r.rating), 2) FROM ratings r WHERE r.provider_id = pp.user_id AND NOT EXISTS (SELECT 1 FROM review_flags rf WHERE rf.rating_id = r.id AND rf.status = 'hidden')) AS avg_rating,
              (SELECT COUNT(*) FROM ratings r WHERE r.provider_id = pp.user_id AND NOT EXISTS (SELECT 1 FROM review_flags rf WHERE rf.rating_id = r.id AND rf.status = 'hidden')) AS total_ratings,
              (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = pp.user_id AND b.status = 'completed') AS completed_jobs
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       WHERE pp.user_id = ? AND pp.approval_status = 'approved' AND u.is_active = TRUE`,
      [id]
    );

    if (!profiles.length) {
      return sendError(res, 'Provider not found or not yet approved', 404);
    }

    // Fetch active services using provider_profiles.id
    const [services] = await pool.query(
      `SELECT s.id AS service_id, s.name AS service_name, s.description AS service_description,
              COALESCE(ps.custom_price, s.base_price) AS base_price,
              sc.id AS category_id, sc.name AS category_name, sc.slug AS category_slug
       FROM provider_services ps
       JOIN services s ON s.id = ps.service_id AND s.is_active = TRUE
       JOIN service_categories sc ON sc.id = s.category_id AND sc.is_active = TRUE
       WHERE ps.provider_id = ? AND ps.is_active = TRUE`,
      [profiles[0].id]
    );

    return sendSuccess(res, 'Provider profile fetched', {
      provider: { ...profiles[0], services },
    });
  } catch (err) {
    console.error('getProviderPublicProfile error:', err);
    return sendError(res, 'Failed to fetch provider profile', 500);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Build factual, deterministic ranking explanation from real DB fields
// ─────────────────────────────────────────────────────────────────────────────
function buildRankingExplanation(row) {
  const availabilityPart = row.is_available ? 'Available now' : 'Currently unavailable';
  const totalRatings = Number(row.total_ratings) || 0;
  const completedJobs = Number(row.completed_jobs) || 0;

  const ratingPart = totalRatings > 0 && row.avg_rating !== null
    ? `${Number(row.avg_rating).toFixed(1)} rating (${totalRatings} ${totalRatings === 1 ? 'review' : 'reviews'})`
    : 'No ratings yet';

  const jobsPart = `${completedJobs} completed ${completedJobs === 1 ? 'job' : 'jobs'}`;

  return `${availabilityPart} · ${ratingPart} · ${jobsPart}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. GET /providers — list approved providers (filtered + deterministically ranked)
// ─────────────────────────────────────────────────────────────────────────────
export async function getApprovedProviders(req, res) {
  try {
    const { category, city, state, pincode, search, serviceId, includeBusy } = req.query;

    // FK relationships:
    //   provider_services.provider_id -> provider_profiles.id
    //   bookings.provider_id          -> users.id
    //   ratings.provider_id           -> users.id
    // Pre-aggregated derived tables avoid N+1 queries and join fan-out.
    let query = `
      SELECT
        pp.id AS provider_profile_id,
        pp.user_id, pp.bio, pp.avatar_url, pp.experience_years, pp.hourly_rate,
        pp.city, pp.state, pp.is_available, pp.availability_note,
        u.name,
        MAX(r_agg.avg_rating) AS avg_rating,
        COALESCE(MAX(r_agg.total_ratings), 0) AS total_ratings,
        COALESCE(MAX(b_agg.completed_jobs), 0) AS completed_jobs,
        (CASE WHEN pp.is_available = TRUE THEN 30 ELSE 0 END) AS availability_score,
        ROUND(
          CASE WHEN COALESCE(MAX(r_agg.total_ratings), 0) > 0
            THEN (MAX(r_agg.raw_avg_rating) / 5) * 40
            ELSE 0
          END,
          2
        ) AS rating_score,
        LEAST(COALESCE(MAX(b_agg.completed_jobs), 0), 20) AS completed_bookings_score,
        LEAST(COALESCE(MAX(r_agg.total_ratings), 0), 10) AS reviews_score,
        ROUND(
          (CASE WHEN pp.is_available = TRUE THEN 30 ELSE 0 END) +
          (CASE WHEN COALESCE(MAX(r_agg.total_ratings), 0) > 0
            THEN (MAX(r_agg.raw_avg_rating) / 5) * 40
            ELSE 0
          END) +
          LEAST(COALESCE(MAX(b_agg.completed_jobs), 0), 20) +
          LEAST(COALESCE(MAX(r_agg.total_ratings), 0), 10),
          2
        ) AS ranking_score,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ' • ') AS services_summary,
        GROUP_CONCAT(DISTINCT sc.name ORDER BY sc.name SEPARATOR ', ') AS categories_summary
      FROM provider_profiles pp
      JOIN users u ON u.id = pp.user_id
      LEFT JOIN provider_services ps ON ps.provider_id = pp.id AND ps.is_active = TRUE
      LEFT JOIN services s ON s.id = ps.service_id AND s.is_active = TRUE
      LEFT JOIN service_categories sc ON sc.id = s.category_id AND sc.is_active = TRUE
      LEFT JOIN (
        SELECT provider_id,
               AVG(rating) AS raw_avg_rating,
               ROUND(AVG(rating), 2) AS avg_rating,
               COUNT(*) AS total_ratings
        FROM ratings
        WHERE rating BETWEEN 1 AND 5
          AND NOT EXISTS (
            SELECT 1 FROM review_flags rf
            WHERE rf.rating_id = ratings.id AND rf.status = 'hidden'
          )
        GROUP BY provider_id
      ) r_agg ON r_agg.provider_id = pp.user_id
      LEFT JOIN (
        SELECT provider_id,
               COUNT(*) AS completed_jobs
        FROM bookings
        WHERE status = 'completed' AND provider_id IS NOT NULL
        GROUP BY provider_id
      ) b_agg ON b_agg.provider_id = pp.user_id
      WHERE pp.approval_status = 'approved'
        AND u.is_active = TRUE
    `;

    const params = [];

    // Filter by active availability (unless explicitly requesting unavailable providers too)
    if (includeBusy !== 'true') {
      query += ' AND pp.is_available = TRUE';
    }

    // Filter by category (slug or numeric id)
    if (category) {
      if (/^\d+$/.test(category)) {
        query += ' AND sc.id = ?';
        params.push(Number(category));
      } else {
        query += ' AND sc.slug = ?';
        params.push(category);
      }
    }

    // Filter by specific service ID
    if (serviceId) {
      query += ' AND s.id = ?';
      params.push(Number(serviceId));
    }

    // Location filters (city, state, pincode — parameterized SQL; Step 7 preserved)
    if (city) {
      query += ' AND LOWER(pp.city) LIKE LOWER(?)';
      params.push(`%${city.trim()}%`);
    }

    if (state) {
      query += ' AND LOWER(pp.state) LIKE LOWER(?)';
      params.push(`%${state.trim()}%`);
    }

    if (pincode) {
      query += ' AND pp.pincode = ?';
      params.push(pincode.trim());
    }

    // Database-driven keyword search
    if (search) {
      query += ' AND (u.name LIKE ? OR s.name LIKE ? OR sc.name LIKE ? OR pp.city LIKE ? OR pp.bio LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    // Deterministic tie-breaking:
    //   1. Higher ranking_score
    //   2. Higher avg_rating
    //   3. More completed_jobs
    //   4. Provider user_id ascending
    query += `
      GROUP BY
        pp.id, pp.user_id, pp.bio, pp.avatar_url, pp.experience_years, pp.hourly_rate,
        pp.city, pp.state, pp.is_available, pp.availability_note, u.name
      ORDER BY
        ranking_score DESC,
        COALESCE(MAX(r_agg.raw_avg_rating), 0) DESC,
        COALESCE(MAX(b_agg.completed_jobs), 0) DESC,
        pp.user_id ASC
    `;

    const [rows] = await pool.query(query, params);

    const providers = rows.map((row) => ({
      provider_profile_id: row.provider_profile_id,
      user_id: row.user_id,
      bio: row.bio,
      avatar_url: row.avatar_url,
      experience_years: row.experience_years,
      hourly_rate: row.hourly_rate,
      city: row.city,
      state: row.state,
      is_available: row.is_available,
      availability_note: row.availability_note,
      name: row.name,
      avg_rating: row.avg_rating !== null ? Number(row.avg_rating) : null,
      total_ratings: Number(row.total_ratings) || 0,
      completed_jobs: Number(row.completed_jobs) || 0,
      services_summary: row.services_summary,
      categories_summary: row.categories_summary,
      ranking_score: Number(row.ranking_score) || 0,
      ranking_breakdown: {
        availability: Number(row.availability_score) || 0,
        rating: Number(row.rating_score) || 0,
        completed_bookings: Number(row.completed_bookings_score) || 0,
        reviews: Number(row.reviews_score) || 0,
      },
      ranking_explanation: buildRankingExplanation(row),
    }));

    return sendSuccess(res, 'Approved providers fetched', { providers });
  } catch (err) {
    console.error('getApprovedProviders error:', err);
    return sendError(res, 'Failed to fetch providers', 500);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. PATCH /provider/profile/availability — toggle is_available
// ─────────────────────────────────────────────────────────────────────────────
export async function toggleAvailability(req, res) {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      'SELECT is_available FROM provider_profiles WHERE user_id = ?',
      [userId]
    );

    if (!rows.length) {
      return sendError(res, 'Provider profile not found', 404);
    }

    const newValue = rows[0].is_available ? 0 : 1;

    await pool.query(
      'UPDATE provider_profiles SET is_available = ?, updated_at = NOW() WHERE user_id = ?',
      [newValue, userId]
    );

    return sendSuccess(res, 'Availability toggled', { is_available: Boolean(newValue) });
  } catch (err) {
    console.error('toggleAvailability error:', err);
    return sendError(res, 'Failed to toggle availability', 500);
  }
}
