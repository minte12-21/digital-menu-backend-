// controllers/authController.js
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

// POST /api/admin/login
// Body: { username, password }
export async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    const [rows] = await pool.query(
      'SELECT id, username, password_hash FROM admins WHERE username = ? LIMIT 1',
      [username]
    );

    const admin = rows[0];
    // Compare against a dummy hash even when the user doesn't exist,
    // so response timing doesn't leak whether the username is valid.
    const passwordHash = admin ? admin.password_hash : '$2b$10$invalidsaltinvalidsaltinvalidsaltuOe';
    const isMatch = await bcrypt.compare(password, passwordHash);

    if (!admin || !isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { sub: admin.id, username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({ token, admin: { id: admin.id, username: admin.username } });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Something went wrong during login.' });
  }
}

// POST /api/admin/change-password
// Requires a valid token (requireAdminAuth sets req.admin).
// Body: { currentPassword, newPassword }
export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }

    // req.admin.id comes from the verified token, not from req.body —
    // an admin can only ever change their OWN password this way.
    const [rows] = await pool.query(
      'SELECT id, password_hash FROM admins WHERE id = ? LIMIT 1',
      [req.admin.id]
    );
    const admin = rows[0];
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE admins SET password_hash = ? WHERE id = ?', [newHash, admin.id]);

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ message: 'Something went wrong while changing the password.' });
  }
}