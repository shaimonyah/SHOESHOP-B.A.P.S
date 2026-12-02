const express = require('express');
const db = require('../config/db');
const { asyncHandler } = require('../utils');
const router = express.Router();

router.get('/store-settings', asyncHandler(async (_req, res) => {
  const [rows] = await db.query('SELECT store_name, logo_url, contact_email, contact_number, store_address FROM store_settings WHERE setting_id = 1');
  res.json(rows[0] || { store_name: 'B.A.P.S. Shoe Shop', logo_url: null });
}));

router.get('/categories', asyncHandler(async (_req, res) => {
  const [rows] = await db.query('SELECT category_id, gender, category_name, description FROM categories WHERE is_active = 1 ORDER BY gender, category_name');
  res.json(rows);
}));

router.get('/', asyncHandler(async (req, res) => {
  const params = [];
  let where = "WHERE p.product_status = 'active' AND c.is_active = 1";
  if (req.query.gender && ['Men', 'Women', 'Unisex'].includes(req.query.gender)) {
    where += ' AND c.gender = ?'; params.push(req.query.gender);
  }
  if (req.query.category_id) { where += ' AND p.category_id = ?'; params.push(Number(req.query.category_id)); }
  if (req.query.search) { where += ' AND (p.product_name LIKE ? OR p.description LIKE ?)'; params.push(`%${req.query.search}%`, `%${req.query.search}%`); }
  const [rows] = await db.query(
    `SELECT p.product_id, p.category_id, p.product_name, p.description, p.price, p.image_url, p.product_status, p.created_at, c.gender, c.category_name,
      COALESCE((SELECT SUM(pv.stock_quantity) FROM product_variants pv WHERE pv.product_id = p.product_id AND pv.is_active = 1), 0) AS total_stock
     FROM products p JOIN categories c ON c.category_id = p.category_id ${where} ORDER BY p.created_at DESC`, params
  );
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.*, c.gender, c.category_name FROM products p JOIN categories c ON c.category_id = p.category_id
     WHERE p.product_id = ? AND p.product_status = 'active' AND c.is_active = 1 LIMIT 1`, [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Product not found.' });
  const [variants] = await db.query(
    'SELECT variant_id, sku, size, color, stock_quantity FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY size, color',
    [req.params.id]
  );
  res.json({ ...rows[0], variants });
}));

module.exports = router;
