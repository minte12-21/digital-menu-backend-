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

// ------------------------------------------------------------
// GET /api/products
// Public route — only ever returns visible products.
// ------------------------------------------------------------
export async function getPublicProducts(req, res) {
  try {
    const { category } = req.query;

    let sql = 'SELECT id, title, title_am, description, description_am, price, category, image_url, created_at FROM products WHERE is_visible = TRUE';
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
// Admin route — creates a new product. Expects multipart/form-data
// with fields: title, description, price, category, and an "image" file.
// ------------------------------------------------------------
export async function createProduct(req, res) {
  try {
    const { title, description = '', price, category = 'General' } = req.body;

    if (!title || price === undefined) {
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
      `INSERT INTO products (title, description, price, category, image_url, image_public_id, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
      [title, description, numericPrice, category, uploadResult.secure_url, uploadResult.public_id]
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
// Admin route — edits title/description/price/category, and
// optionally replaces the image if a new file is sent.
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

    let imageUrl = existing.image_url;
    let imagePublicId = existing.image_public_id;

    // Only touch Cloudinary if a new image file was actually sent.
    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(req.file.buffer);
      imageUrl = uploadResult.secure_url;
      imagePublicId = uploadResult.public_id;

      // Best-effort cleanup of the old asset; don't fail the request
      // if this errors, since the product record is still valid.
      cloudinary.uploader.destroy(existing.image_public_id).catch((err) =>
        console.warn('Cloudinary cleanup warning:', err.message)
      );
    }

    const updated = {
      title: title ?? existing.title,
      description: description ?? existing.description,
      price: price !== undefined ? Number(price) : existing.price,
      category: category ?? existing.category,
    };

    if (Number.isNaN(updated.price) || updated.price < 0) {
      return res.status(400).json({ message: 'Price must be a valid non-negative number.' });
    }

    await pool.query(
      `UPDATE products
       SET title = ?, description = ?, price = ?, category = ?, image_url = ?, image_public_id = ?
       WHERE id = ?`,
      [updated.title, updated.description, updated.price, updated.category, imageUrl, imagePublicId, id]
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
// Admin route — flips is_visible without touching anything else.
// This is the "Hide / View" switch on the dashboard.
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
// Admin route — permanently deletes a product and its Cloudinary asset.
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