-- ============================================================
-- Hotel & Restaurant App — MySQL Schema
-- Select your database first (e.g. digitalmenu), then import.
-- ============================================================

CREATE TABLE IF NOT EXISTS admins (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(150) NOT NULL,
  title_am         VARCHAR(150) NULL,
  description      TEXT,
  description_am   TEXT NULL,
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

INSERT INTO products (title, title_am, description, description_am, price, category, image_url, image_public_id, is_visible) VALUES
  ('Grilled Tibs Platter', 'የጥብስ ሳህን', 'Pan-seared beef, rosemary, onion, served with rice or injera.', 'በድስት የተጠበሰ የበሬ ሥጋ ከሮዝመሪና ሽንኩርት ጋር፣ ከሩዝ ወይም ከእንጀራ ጋር ይቀርባል።', 400.00, 'Lunch', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', TRUE),
  ('Doro Wat', 'ዶሮ ወጥ', 'Traditional chicken stew, berbere, hard-boiled egg, injera.', 'ባህላዊ የዶሮ ወጥ በበርበሬ፣ በተቀቀለ እንቁላልና በእንጀራ።', 440.00, 'Dinner', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', TRUE),
  ('Origin Pour-Over', 'የኦሪጅን ቡና', 'Single-origin coffee, hand-poured to order.', 'ከአንድ ምንጭ የተገኘ ቡና፣ በትዕዛዝ በእጅ የሚጠመቅ።', 150.00, 'Drinks', 'https://res.cloudinary.com/demo/image/upload/sample.jpg', 'sample', FALSE);