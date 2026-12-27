import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

/**
 * GET /api/v1/addresses
 * List all saved addresses belonging to the authenticated customer.
 */
export const getMyAddresses = async (req, res, next) => {
  try {
    const [addresses] = await pool.query(
      `SELECT id, user_id, label, address_line, city, state, pincode, is_default, created_at
       FROM addresses
       WHERE user_id = ?
       ORDER BY is_default DESC, created_at DESC`,
      [req.user.id]
    );

    return sendSuccess(res, 'Addresses retrieved successfully', { addresses });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/addresses/:id
 * Fetch a single address owned by the authenticated customer.
 */
export const getAddressById = async (req, res, next) => {
  try {
    const addressId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT id, user_id, label, address_line, city, state, pincode, is_default, created_at
       FROM addresses
       WHERE id = ? AND user_id = ?`,
      [addressId, req.user.id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Address not found.', 404);
    }

    return sendSuccess(res, 'Address retrieved successfully', { address: rows[0] });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/addresses
 * Add a new address for the authenticated customer.
 * First address is automatically marked default.
 */
export const createAddress = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const userId = req.user.id;
    const {
      label = 'Home',
      address_line,
      city,
      state = null,
      pincode,
      is_default = false,
    } = req.body;

    // Check if customer already has any saved addresses
    const [[{ count }]] = await connection.query(
      'SELECT COUNT(*) AS count FROM addresses WHERE user_id = ?',
      [userId]
    );

    const makeDefault = Boolean(is_default) || count === 0;

    if (makeDefault) {
      await connection.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = ?',
        [userId]
      );
    }

    const [result] = await connection.query(
      `INSERT INTO addresses (user_id, label, address_line, city, state, pincode, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, label.trim(), address_line.trim(), city.trim(), state ? state.trim() : null, pincode.trim(), makeDefault]
    );

    const [createdRows] = await connection.query(
      `SELECT id, user_id, label, address_line, city, state, pincode, is_default, created_at
       FROM addresses
       WHERE id = ?`,
      [result.insertId]
    );

    await connection.commit();
    return sendSuccess(res, 'Address saved successfully', { address: createdRows[0] }, 201);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * PUT /api/v1/addresses/:id
 * Update an existing address owned by the authenticated customer.
 */
export const updateAddress = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const userId = req.user.id;
    const addressId = Number(req.params.id);

    const [existing] = await connection.query(
      'SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );

    if (existing.length === 0) {
      await connection.rollback();
      return sendError(res, 'Address not found.', 404);
    }

    const {
      label,
      address_line,
      city,
      state,
      pincode,
      is_default,
    } = req.body;

    const shouldSetDefault = is_default === true;

    if (shouldSetDefault) {
      await connection.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = ?',
        [userId]
      );
    }

    const updates = [];
    const values = [];

    if (label !== undefined) {
      updates.push('label = ?');
      values.push(label.trim());
    }
    if (address_line !== undefined) {
      updates.push('address_line = ?');
      values.push(address_line.trim());
    }
    if (city !== undefined) {
      updates.push('city = ?');
      values.push(city.trim());
    }
    if (state !== undefined) {
      updates.push('state = ?');
      values.push(state ? state.trim() : null);
    }
    if (pincode !== undefined) {
      updates.push('pincode = ?');
      values.push(pincode.trim());
    }
    if (is_default !== undefined) {
      updates.push('is_default = ?');
      values.push(shouldSetDefault ? true : Boolean(existing[0].is_default));
    }

    if (updates.length > 0) {
      values.push(addressId, userId);
      await connection.query(
        `UPDATE addresses SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
        values
      );
    }

    const [updatedRows] = await connection.query(
      `SELECT id, user_id, label, address_line, city, state, pincode, is_default, created_at
       FROM addresses
       WHERE id = ? AND user_id = ?`,
      [addressId, userId]
    );

    await connection.commit();
    return sendSuccess(res, 'Address updated successfully', { address: updatedRows[0] });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * PATCH /api/v1/addresses/:id/default
 * Mark one of the customer's addresses as the default address.
 */
export const setDefaultAddress = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const userId = req.user.id;
    const addressId = Number(req.params.id);

    const [existing] = await connection.query(
      'SELECT id FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );

    if (existing.length === 0) {
      await connection.rollback();
      return sendError(res, 'Address not found.', 404);
    }

    await connection.query(
      'UPDATE addresses SET is_default = FALSE WHERE user_id = ?',
      [userId]
    );

    await connection.query(
      'UPDATE addresses SET is_default = TRUE WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );

    const [updatedRows] = await connection.query(
      `SELECT id, user_id, label, address_line, city, state, pincode, is_default, created_at
       FROM addresses
       WHERE id = ? AND user_id = ?`,
      [addressId, userId]
    );

    await connection.commit();
    return sendSuccess(res, 'Default address updated', { address: updatedRows[0] });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * DELETE /api/v1/addresses/:id
 * Delete an address owned by the authenticated customer.
 * If it was the default address, promote the newest remaining address.
 */
export const deleteAddress = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const userId = req.user.id;
    const addressId = Number(req.params.id);

    const [existing] = await connection.query(
      'SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );

    if (existing.length === 0) {
      await connection.rollback();
      return sendError(res, 'Address not found.', 404);
    }

    const wasDefault = Boolean(existing[0].is_default);

    await connection.query(
      'DELETE FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );

    if (wasDefault) {
      const [remaining] = await connection.query(
        'SELECT id FROM addresses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
        [userId]
      );
      if (remaining.length > 0) {
        await connection.query(
          'UPDATE addresses SET is_default = TRUE WHERE id = ? AND user_id = ?',
          [remaining[0].id, userId]
        );
      }
    }

    await connection.commit();
    return sendSuccess(res, 'Address deleted successfully', { deletedId: addressId });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return sendError(
        res,
        'This address is linked to an existing booking and cannot be deleted.',
        409
      );
    }
    next(error);
  } finally {
    connection.release();
  }
};
