// controllers/productController.js
import { pool } from '../config/db.js';
import cloudinary from '../config/cloudinary.js';

const CLOUDINARY_FOLDER = 'hotel-restaurant-products';

// Streams a multer memory buffer up to Cloudinary and resolves with
// the upload result ({ secure_url, public_id, ... }).
function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: CLOUDINARY_FOLDER, resource_type: 'image' },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(buffer);
  });
}

// Trims an optional text field; returns null when empty or missing.
function cleanOptional(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

// ------------------------------------------------------------
// GET /api/products
// Public route — only ever returns visible products.
// ------------------------------------------------------------
export async function getPublicProducts(req, res) {
  try {
    const { category } = req.query;

    let sql =
      'SELECT id, title, title_am, description, description_am, price, category, image_url, created_at FROM products WHERE is_visible = TRUE';
    const params = [];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    sql += ' ORDER BY created_at DESC';

    const [rows] = await pool.query(sql, params);
    return res.json(rows);
  } catch (err) {
    console.error('getPublicProducts error:', err);
    return res.status(500).json({ message: 'Failed to load menu items.' });
  }
}

// ------------------------------------------------------------
// GET /api/admin/products
// Admin route — returns every product regardless of visibility.
// ------------------------------------------------------------
export async function getAllProductsAdmin(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM products ORDER BY created_at DESC'
    );
    return res.json(rows);
  } catch (err) {
    console.error('getAllProductsAdmin error:', err);
    return res.status(500).json({ message: 'Failed to load products.' });
  }
}

// ------------------------------------------------------------
// POST /api/admin/products
// multipart/form-data: title, title_am, description, description_am,
// price, category, and an "image" file.
// ------------------------------------------------------------
export async function createProduct(req, res) {
  try {
    const { title, description = '', price, category = 'General' } = req.body;
    const titleAm = cleanOptional(req.body.title_am);
    const descriptionAm = cleanOptional(req.body.description_am);

    if (!title || !title.trim() || price === undefined) {
      return res.status(400).json({ message: 'Title and price are required.' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'A product image is required.' });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: 'Price must be a valid non-negative number.' });
    }

    const uploadResult = await uploadBufferToCloudinary(req.file.buffer);

    const [result] = await pool.query(
      `INSERT INTO products
         (title, title_am, description, description_am, price, category, image_url, image_public_id, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        title.trim(),
        titleAm,
        description,
        descriptionAm,
        numericPrice,
        category,
        uploadResult.secure_url,
        uploadResult.public_id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    return res.status(201).json(rows[0]);
  } catch (err) {
    console.error('createProduct error:', err);
    return res.status(500).json({ message: 'Failed to create product.' });
  }
}

// ------------------------------------------------------------
// PUT /api/admin/products/:id
// Edits text fields (English + Amharic) and optionally replaces the image.
// ------------------------------------------------------------
export async function updateProduct(req, res) {
  try {
    const { id } = req.params;
    const { title, description, price, category } = req.body;

    const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    const existing = existingRows[0];
    if (!existing) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const updated = {
      title: title ?? existing.title,
      title_am:
        req.body.title_am !== undefined ? cleanOptional(req.body.title_am) : existing.title_am,
      description: description ?? existing.description,
      description_am:
        req.body.description_am !== undefined
          ? cleanOptional(req.body.description_am)
          : existing.description_am,
      price: price !== undefined ? Number(price) : existing.price,
      category: category ?? existing.category,
    };

    // Validate BEFORE touching Cloudinary so a bad request never
    // uploads a new image or deletes the old one.
    if (!String(updated.title).trim()) {
      return res.status(400).json({ message: 'Title is required.' });
    }
    if (Number.isNaN(updated.price) || updated.price < 0) {
      return res.status(400).json({ message: 'Price must be a valid non-negative number.' });
    }

    let imageUrl = existing.image_url;
    let imagePublicId = existing.image_public_id;

    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(req.file.buffer);
      imageUrl = uploadResult.secure_url;
      imagePublicId = uploadResult.public_id;

      cloudinary.uploader.destroy(existing.image_public_id).catch((err) =>
        console.warn('Cloudinary cleanup warning:', err.message)
      );
    }

    await pool.query(
      `UPDATE products
       SET title = ?, title_am = ?, description = ?, description_am = ?,
           price = ?, category = ?, image_url = ?, image_public_id = ?
       WHERE id = ?`,
      [
        String(updated.title).trim(),
        updated.title_am,
        updated.description,
        updated.description_am,
        updated.price,
        updated.category,
        imageUrl,
        imagePublicId,
        id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    return res.json(rows[0]);
  } catch (err) {
    console.error('updateProduct error:', err);
    return res.status(500).json({ message: 'Failed to update product.' });
  }
}

// ------------------------------------------------------------
// PATCH /api/admin/products/:id/toggle
// Flips is_visible — the "Visible / Hidden" switch on the dashboard.
// ------------------------------------------------------------
export async function toggleVisibility(req, res) {
  try {
    const { id } = req.params;

    const [rows] = await pool.query('SELECT is_visible FROM products WHERE id = ?', [id]);
    const product = rows[0];
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const newVisibility = !product.is_visible;
    await pool.query('UPDATE products SET is_visible = ? WHERE id = ?', [newVisibility, id]);

    return res.json({ id: Number(id), is_visible: newVisibility });
  } catch (err) {
    console.error('toggleVisibility error:', err);
    return res.status(500).json({ message: 'Failed to update visibility.' });
  }
}

// ------------------------------------------------------------
// DELETE /api/admin/products/:id
// ------------------------------------------------------------
export async function deleteProduct(req, res) {
  try {
    const { id } = req.params;

    const [rows] = await pool.query('SELECT image_public_id FROM products WHERE id = ?', [id]);
    const product = rows[0];
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    await pool.query('DELETE FROM products WHERE id = ?', [id]);
    cloudinary.uploader.destroy(product.image_public_id).catch((err) =>
      console.warn('Cloudinary cleanup warning:', err.message)
    );

    return res.status(204).send();
  } catch (err) {
    console.error('deleteProduct error:', err);
    return res.status(500).json({ message: 'Failed to delete product.' });
  }
}