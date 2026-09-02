// routes/auth.js
import express from 'express';
import { login, changePassword } from '../controllers/authController.js';
import { requireAdminAuth } from '../middleware/auth.js';

const router = express.Router();

// POST /api/admin/login
router.post('/login', login);

// POST /api/admin/change-password (requires a valid token)
router.post('/change-password', requireAdminAuth, changePassword);

export default router;