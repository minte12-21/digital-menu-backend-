// scripts/createAdmin.js
// Usage: npm run create-admin -- <username> <password>
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

async function main() {
  const [username, password] = process.argv.slice(2);

  if (!username || !password) {
    console.error('Usage: npm run create-admin -- <username> <password>');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await pool.query(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
    [username, passwordHash]
  );

  console.log(`✓ Admin "${username}" created/updated.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to create admin:', err);
  process.exit(1);
});
