// routes/products.js
import express from 'express';
import upload from '../middleware/upload.js';
import { requireAdminAuth } from '../middleware/auth.js';
import {
  getPublicProducts,
  getAllProductsAdmin,
  createProduct,
  updateProduct,
  toggleVisibility,
  deleteProduct,
} from '../controllers/productController.js';

// ---------- Public router — mounted at /api/products ----------
export const publicRouter = express.Router();
publicRouter.get('/', getPublicProducts);

// ---------- Admin router — mounted at /api/admin/products ----------
// Every route here requires a valid admin JWT.
export const adminRouter = express.Router();
adminRouter.use(requireAdminAuth);

adminRouter.get('/', getAllProductsAdmin);
adminRouter.post('/', upload.single('image'), createProduct);
adminRouter.put('/:id', upload.single('image'), updateProduct);
adminRouter.patch('/:id/toggle', toggleVisibility);
adminRouter.delete('/:id', deleteProduct);
