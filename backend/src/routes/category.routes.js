import { Router } from 'express';
import { query } from 'express-validator';
import { getCategories, getCategoriesWithServices, searchServices } from '../controllers/category.controller.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const searchServicesValidation = [
  query('q').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('Search query must be under 100 characters'),
  query('categoryId').optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage('categoryId must be a valid positive integer'),
  validate,
];

// Public — categories, categories with nested services, and service search
router.get('/services', searchServicesValidation, searchServices);
router.get('/with-services', getCategoriesWithServices);
router.get('/', getCategories);

export default router;

