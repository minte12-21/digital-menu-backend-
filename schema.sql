-- ============================================================
-- Hotel & Restaurant App — MySQL Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS hotel_restaurant_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE hotel_restaurant_db;

-- ------------------------------------------------------------
-- Admins — kept minimal on purpose. One row per staff login.
-- Passwords are stored as bcrypt hashes, never plain text.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admins (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- Products — menu items / rooms / services. image_url stores
-- the Cloudinary secure_url; image_public_id is kept so we can
-- delete/replace the asset on Cloudinary later without another
-- lookup. is_visible is the hide/view toggle the admin controls.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(150) NOT NULL,
  description      TEXT,
  price            DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  category         VARCHAR(60) NOT NULL DEFAULT 'General',
  image_url        VARCHAR(500) NOT NULL,
  image_public_id  VARCHAR(255) NOT NULL,
  is_visible       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_is_visible (is_visible),
  INDEX idx_category (category)
);

-- ------------------------------------------------------------
-- Seed an admin user for local development.
-- Username: admin   Password: ChangeMe123!
-- (hash below corresponds to that password — replace before
-- deploying to production; see server/scripts/createAdmin.js)
-- ------------------------------------------------------------
-- INSERT INTO admins (username, password_hash) VALUES
--   ('admin', '$2b$10$replace.with.a.real.bcrypt.hash.......................');

-- ------------------------------------------------------------
-- A few sample products so the menu isn't empty on first run.
-- ------------------------------------------------------------
INSERT INTO products (title, description, price, category, image_url, image_public_id, is_visible) VALUES
  ('Grilled Tibs Platter', 'Pan-seared beef, rosemary, onion, served with rice or injera.', 400.00, 'Lunch', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', TRUE),
  ('Doro Wat', 'Traditional chicken stew, berbere, hard-boiled egg, injera.', 440.00, 'Dinner', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', TRUE),
  ('Origin Pour-Over', 'Single-origin coffee, hand-poured to order.', 150.00, 'Drinks', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', FALSE);
