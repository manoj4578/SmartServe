import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

/**
 * GET /api/v1/categories
 * Public endpoint — returns all active service categories.
 * Supports ?includeServices=true to nest active services inside each category.
 */
export const getCategories = async (req, res, next) => {
  try {
    const includeServices = req.query.includeServices === 'true';

    const [categories] = await pool.query(
      'SELECT id, name, slug, description, icon FROM service_categories WHERE is_active = TRUE ORDER BY name ASC'
    );

    if (includeServices) {
      const [services] = await pool.query(
        'SELECT id, category_id, name, description, base_price FROM services WHERE is_active = TRUE ORDER BY name ASC'
      );

      const categoriesWithServices = categories.map((cat) => ({
        ...cat,
        services: services.filter((s) => s.category_id === cat.id),
      }));

      return sendSuccess(res, 'Service categories with services retrieved successfully', {
        categories: categoriesWithServices,
      });
    }

    return sendSuccess(res, 'Service categories retrieved successfully', { categories });
  } catch (error) {
    next(error);
  }
};

export const getCategoriesWithServices = async (req, res, next) => {
  req.query.includeServices = 'true';
  return getCategories(req, res, next);
};

/**
 * GET /api/v1/categories/services
 * Database-driven service search across categories.
 */
export const searchServices = async (req, res, next) => {
  try {
    const { q, categoryId } = req.query;
    let query = `
      SELECT s.id, s.category_id, s.name, s.description, s.base_price,
             sc.name AS category_name, sc.slug AS category_slug, sc.icon AS category_icon
      FROM services s
      JOIN service_categories sc ON sc.id = s.category_id
      WHERE s.is_active = TRUE AND sc.is_active = TRUE
    `;
    const params = [];

    if (q) {
      query += ' AND (s.name LIKE ? OR s.description LIKE ? OR sc.name LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    if (categoryId) {
      query += ' AND s.category_id = ?';
      params.push(categoryId);
    }

    query += ' ORDER BY sc.name ASC, s.name ASC';

    const [rows] = await pool.query(query, params);
    return sendSuccess(res, 'Services search results', { services: rows });
  } catch (error) {
    next(error);
  }
};

