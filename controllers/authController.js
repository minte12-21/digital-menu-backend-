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
