// config/db.js
// A shared mysql2 connection pool. Using a pool (instead of a single
// connection) lets Express handle concurrent requests safely.
import 'dotenv/config';
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

// Fail fast on startup if the DB is unreachable, rather than
// discovering it on the first request.
export async function verifyConnection() {
  const conn = await pool.getConnection();
  await conn.ping();
  conn.release();
}
