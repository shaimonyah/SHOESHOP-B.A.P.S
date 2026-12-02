const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticate, requireAdmin, requireSuperAdmin } = require('../middleware/auth');
const { asyncHandler, generateSku } = require('../utils');
const { sendOrderNotification } = require('../services/email');
const router = express.Router();
router.use(authenticate, requireAdmin);
router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) return res.status(400).json({ message: 'Invalid ID.' });
  next();
});

const uploadDir = path.join(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${{ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[file.mimetype]}`)
});
const upload = multer({ storage, limits: { fileSize: 4 * 1024 * 1024 }, fileFilter: (_req, file, cb) => {
  if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return cb(null, true);
  cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'));
} });

router.get('/settings', asyncHandler(async (_req, res) => {
  const [rows] = await db.query('SELECT store_name, contact_email, contact_number, store_address, logo_url FROM store_settings WHERE setting_id = 1');
  res.json(rows[0] || { store_name: 'B.A.P.S. Shoe Shop', contact_email: '', contact_number: '', store_address: '', logo_url: null });
}));
router.put('/settings', asyncHandler(async (req, res) => {
  const storeName = String(req.body.store_name || '').trim();
  if (!storeName) return res.status(400).json({ message: 'Store name is required.' });
  await db.query(`INSERT INTO store_settings (setting_id, store_name, contact_email, contact_number, store_address)
    VALUES (1, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE store_name = VALUES(store_name), contact_email = VALUES(contact_email), contact_number = VALUES(contact_number), store_address = VALUES(store_address)`,
    [storeName, String(req.body.contact_email || '').trim() || null, String(req.body.contact_number || '').trim() || null, String(req.body.store_address || '').trim() || null]);
  res.json({ message: 'Store information saved.' });
}));
router.post('/settings/logo', upload.single('image'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose an image first.' });
  const logoUrl = `/uploads/${req.file.filename}`;
  await db.query(`INSERT INTO store_settings (setting_id, store_name, logo_url) VALUES (1, 'B.A.P.S. Shoe Shop', ?)
    ON DUPLICATE KEY UPDATE logo_url = VALUES(logo_url)`, [logoUrl]);
  res.json({ message: 'Store logo updated.', logo_url: logoUrl });
}));

router.get('/overview', asyncHandler(async (_req, res) => {
  const [[products]] = await db.query("SELECT COUNT(*) AS count FROM products WHERE product_status = 'active'");
  const [[customers]] = await db.query("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'");
  const [[orders]] = await db.query("SELECT COUNT(*) AS count FROM orders");
  const [[pending]] = await db.query("SELECT COUNT(*) AS count FROM orders WHERE order_status = 'pending'");
  const [[sales]] = await db.query("SELECT COALESCE(SUM(total_amount), 0) AS amount FROM orders WHERE order_status NOT IN ('cancelled')");
  const [[lowStock]] = await db.query('SELECT COUNT(*) AS count FROM product_variants WHERE is_active = 1 AND stock_quantity <= 5');
  res.json({ products: products.count, customers: customers.count, orders: orders.count, pending_orders: pending.count, sales: Number(sales.amount), low_stock_variants: lowStock.count });
}));

router.get('/products', asyncHandler(async (_req, res) => {
  const [rows] = await db.query(
    `SELECT p.*, c.gender, c.category_name,
     COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = p.product_id AND is_active = 1), 0) AS total_stock
     FROM products p JOIN categories c ON c.category_id = p.category_id ORDER BY p.created_at DESC`
  );
  res.json(rows);
}));

function parseOptionList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

router.post('/products', upload.single('image'), asyncHandler(async (req, res) => {
  const categoryId = Number(req.body.category_id);
  const productName = String(req.body.product_name || '').trim();
  const price = Number(req.body.price);
  const stock = Number(req.body.stock_quantity);
  const sizes = [...new Set(parseOptionList(req.body.sizes).map((v) => String(v).trim()).filter(Boolean))];
  const colors = [...new Set(parseOptionList(req.body.colors).map((v) => String(v).trim()).filter(Boolean))];

  if (!Number.isInteger(categoryId) || categoryId < 1 || !productName || productName.length > 150 || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ message: 'Choose a category, enter a product name, and provide a valid price.' });
  }
  if (!sizes.length || !colors.length || sizes.some((v) => v.length > 20) || colors.some((v) => v.length > 50)) {
    return res.status(400).json({ message: 'Select at least one valid size and one valid color.' });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ message: 'Enter a valid initial stock quantity.' });
  }

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [categoryRows] = await connection.query(
      'SELECT category_id FROM categories WHERE category_id = ? AND is_active = 1 FOR UPDATE',
      [categoryId]
    );
    if (!categoryRows[0]) {
      await connection.rollback();
      return res.status(400).json({ message: 'The selected category is no longer available. Choose another category.' });
    }

    const [productResult] = await connection.query(
      "INSERT INTO products (category_id, product_name, description, price, image_url, product_status) VALUES (?, ?, ?, ?, ?, ?)",
      [categoryId, productName, String(req.body.description || '').trim() || null, price, imageUrl, req.body.product_status === 'inactive' ? 'inactive' : 'active']
    );

    const variants = [];
    for (const size of sizes) {
      for (const color of colors) {
        const sku = await generateSku(connection, productResult.insertId, size, color);
        const [variantResult] = await connection.query(
          'INSERT INTO product_variants (product_id, sku, size, color, stock_quantity, is_active) VALUES (?, ?, ?, ?, ?, 1)',
          [productResult.insertId, sku, size, color, stock]
        );
        variants.push({ variant_id: variantResult.insertId, sku, size, color });
      }
    }

    await connection.commit();
    res.status(201).json({ message: 'Product created.', product_id: productResult.insertId, variants });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'One of these size and color combinations already exists for this product.' });
    throw error;
  } finally {
    connection.release();
  }
}));

router.put('/products/:id', upload.single('image'), asyncHandler(async (req, res) => {
  const { category_id, product_name, description, price, product_status } = req.body;
  if (!category_id || !String(product_name || '').trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ message: 'Category, product name, and a valid price are required.' });
  }
  const [oldRows] = await db.query('SELECT image_url, category_id FROM products WHERE product_id = ?', [req.params.id]);
  if (!oldRows[0]) return res.status(404).json({ message: 'Product not found.' });
  const [categoryRows] = await db.query('SELECT category_id FROM categories WHERE category_id = ? AND is_active = 1', [Number(category_id)]);
  if (!categoryRows[0]) return res.status(400).json({ message: 'Choose an active category for this product.' });
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : (req.body.image_url === '' ? null : oldRows[0].image_url);
  await db.query(
    'UPDATE products SET category_id = ?, product_name = ?, description = ?, price = ?, image_url = ?, product_status = ? WHERE product_id = ?',
    [Number(category_id), String(product_name || '').trim(), description || null, Number(price), imageUrl, product_status === 'inactive' ? 'inactive' : 'active', req.params.id]
  );
  if (Number(oldRows[0].category_id) !== Number(category_id)) {
    await db.query(
      'DELETE FROM categories WHERE category_id = ? AND is_active = 0 AND NOT EXISTS (SELECT 1 FROM products WHERE products.category_id = categories.category_id)',
      [oldRows[0].category_id]
    );
  }
  res.json({ message: 'Product updated.' });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  // Soft-delete so old order records and foreign-key relationships remain intact.
  await db.query("UPDATE products SET product_status = 'inactive' WHERE product_id = ?", [req.params.id]);
  await db.query('UPDATE product_variants SET is_active = 0 WHERE product_id = ?', [req.params.id]);
  res.json({ message: 'Product archived.' });
}));

router.post('/products/:id/variants', asyncHandler(async (req, res) => {
  const { size, color, stock_quantity } = req.body;
  const stock = Number(stock_quantity);
  if (!size || !color || !Number.isInteger(stock) || stock < 0) return res.status(400).json({ message: 'Size, color, and a non-negative stock quantity are required.' });
  const [products] = await db.query('SELECT product_id FROM products WHERE product_id = ?', [req.params.id]);
  if (!products[0]) return res.status(404).json({ message: 'Product not found.' });
  const connection = await db.getConnection();
  try {
    const sku = await generateSku(connection, req.params.id, size, color); // automatic SKU
    const [result] = await connection.query(
      'INSERT INTO product_variants (product_id, sku, size, color, stock_quantity, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [req.params.id, sku, String(size).trim(), String(color).trim(), stock]
    );
    res.status(201).json({ message: 'Variant created.', variant_id: result.insertId, sku });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That size and color already exists for this product. Update its stock in Inventory instead.' });
    throw error;
  } finally { connection.release(); }
}));

router.post('/products/:id/variants/bulk', asyncHandler(async (req, res) => {
  const sizes = Array.isArray(req.body.sizes) ? [...new Set(req.body.sizes.map((v) => String(v).trim()).filter(Boolean))] : [];
  const colors = Array.isArray(req.body.colors) ? [...new Set(req.body.colors.map((v) => String(v).trim()).filter(Boolean))] : [];
  const stock = Number(req.body.stock_quantity);
  if (!sizes.length || !colors.length || !Number.isInteger(stock) || stock < 0) return res.status(400).json({ message: 'Select at least one size and color, and enter a valid stock quantity.' });
  const [products] = await db.query('SELECT product_id FROM products WHERE product_id = ?', [req.params.id]);
  if (!products[0]) return res.status(404).json({ message: 'Product not found.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const created = [];
    for (const size of sizes) for (const color of colors) {
      const sku = await generateSku(connection, req.params.id, size, color);
      const [result] = await connection.query('INSERT INTO product_variants (product_id, sku, size, color, stock_quantity, is_active) VALUES (?, ?, ?, ?, ?, 1)', [req.params.id, sku, size, color, stock]);
      created.push({ variant_id: result.insertId, sku, size, color });
    }
    await connection.commit();
    res.status(201).json({ message: 'Product options added.', variants: created });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'One of these size and color combinations already exists.' });
    throw error;
  } finally { connection.release(); }
}));

router.get('/inventory', asyncHandler(async (_req, res) => {
  const [rows] = await db.query(
    `SELECT pv.variant_id, pv.product_id, pv.sku, pv.size, pv.color, pv.stock_quantity, pv.is_active, p.product_name
     FROM product_variants pv JOIN products p ON p.product_id = pv.product_id ORDER BY p.product_name, pv.size, pv.color`
  );
  res.json(rows);
}));

router.patch('/inventory/:id', asyncHandler(async (req, res) => {
  const stock = Number(req.body.stock_quantity);
  if (!Number.isInteger(stock) || stock < 0) return res.status(400).json({ message: 'Stock must be a non-negative whole number.' });
  await db.query('UPDATE product_variants SET stock_quantity = ? WHERE variant_id = ?', [stock, req.params.id]);
  res.json({ message: 'Stock updated.' });
}));

router.get('/categories', asyncHandler(async (_req, res) => {
  // Deleted categories are removed from the admin list instead of being shown as inactive.
  const [rows] = await db.query('SELECT * FROM categories WHERE is_active = 1 ORDER BY gender, category_name');
  res.json(rows);
}));
router.post('/categories', asyncHandler(async (req, res) => {
  const gender = req.body.gender;
  const categoryName = String(req.body.category_name || '').trim();
  const description = String(req.body.description || '').trim() || null;
  if (!['Men', 'Women', 'Unisex'].includes(gender) || !categoryName || categoryName.length > 100) {
    return res.status(400).json({ message: 'Choose Men, Women, or Unisex and enter a category name.' });
  }
  const [existing] = await db.query('SELECT category_id, is_active FROM categories WHERE gender = ? AND category_name = ?', [gender, categoryName]);
  if (existing[0]) {
    if (existing[0].is_active) return res.status(409).json({ message: 'This category already exists.' });
    await db.query('UPDATE categories SET description = ?, is_active = 1 WHERE category_id = ?', [description, existing[0].category_id]);
    return res.status(200).json({ message: 'Category added.', category_id: existing[0].category_id });
  }
  const [result] = await db.query('INSERT INTO categories (gender, category_name, description, is_active) VALUES (?, ?, ?, 1)', [gender, categoryName, description]);
  res.status(201).json({ message: 'Category added.', category_id: result.insertId });
}));
router.put('/categories/:id', asyncHandler(async (req, res) => {
  const gender = req.body.gender;
  const categoryName = String(req.body.category_name || '').trim();
  const description = String(req.body.description || '').trim() || null;
  if (!['Men', 'Women', 'Unisex'].includes(gender) || !categoryName || categoryName.length > 100) {
    return res.status(400).json({ message: 'Choose Men, Women, or Unisex and enter a category name.' });
  }
  const [result] = await db.query('UPDATE categories SET gender = ?, category_name = ?, description = ?, is_active = 1 WHERE category_id = ?', [gender, categoryName, description, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Category not found.' });
  res.json({ message: 'Category updated.' });
}));
router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [categoryRows] = await connection.query('SELECT category_id FROM categories WHERE category_id = ? FOR UPDATE', [req.params.id]);
    if (!categoryRows[0]) { await connection.rollback(); return res.status(404).json({ message: 'Category not found.' }); }
    const [[usage]] = await connection.query('SELECT COUNT(*) AS count FROM products WHERE category_id = ?', [req.params.id]);
    if (Number(usage.count) > 0) {
      await connection.rollback();
      return res.status(409).json({ message: `This category is used by ${usage.count} product(s). Move those products to another category before deleting it.` });
    }
    await connection.query('DELETE FROM categories WHERE category_id = ?', [req.params.id]);
    await connection.commit();
    res.json({ message: 'Category deleted.' });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'This category is still linked to a product and cannot be deleted.' });
    throw error;
  } finally { connection.release(); }
}));

router.get('/orders', asyncHandler(async (_req, res) => {
  const [orders] = await db.query(
    `SELECT o.*, u.user_id AS customer_id, u.full_name AS customer_name, u.email, u.phone AS account_phone,
      pay.payment_method, pay.online_payment_type, pay.payment_status, pay.reference_number
     FROM orders o JOIN users u ON u.user_id = o.user_id
     LEFT JOIN payments pay ON pay.order_id = o.order_id
     WHERE NOT EXISTS (
       SELECT 1 FROM admin_recycle_bin rb
       WHERE rb.entity_type = 'order' AND rb.entity_id = o.order_id AND rb.restored_at IS NULL
     )
     ORDER BY o.order_date DESC, o.order_id DESC`
  );
  for (const order of orders) {
    const [items] = await db.query('SELECT product_name, size, color, unit_price, quantity, subtotal FROM order_items WHERE order_id = ?', [order.order_id]);
    order.items = items;
  }
  res.json(orders);
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT o.*, u.user_id AS customer_id, u.full_name AS customer_name, u.email AS customer_email,
      u.phone AS account_phone, u.address_region, u.address_region_code, u.address_province,
      u.address_province_code, u.address_city, u.address_city_code, u.address_barangay,
      u.address_barangay_code, u.address_street_address, u.address_postal_code,
      pay.payment_method, pay.online_payment_type, pay.payment_status, pay.amount AS payment_amount,
      pay.reference_number, pay.created_at AS payment_created_at, pay.paid_at
     FROM orders o JOIN users u ON u.user_id = o.user_id
     LEFT JOIN payments pay ON pay.order_id = o.order_id
     WHERE o.order_id = ? LIMIT 1`, [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Order not found.' });
  const order = rows[0];
  const [items] = await db.query('SELECT product_name, size, color, unit_price, quantity, subtotal FROM order_items WHERE order_id = ? ORDER BY order_item_id', [req.params.id]);
  const [history] = await db.query(
    `SELECT h.history_id, h.old_status, h.new_status, h.remarks, h.changed_at, u.full_name AS changed_by_name
     FROM order_status_history h LEFT JOIN users u ON u.user_id = h.changed_by
     WHERE h.order_id = ? ORDER BY h.changed_at ASC, h.history_id ASC`, [req.params.id]
  );
  res.json({ order, items, history });
}));

router.delete('/orders/:id', asyncHandler(async (req, res) => {
  const [rows] = await db.query('SELECT order_id, order_number, order_status, total_amount FROM orders WHERE order_id = ?', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ message: 'Order not found.' });
  const [activeArchive] = await db.query("SELECT archive_id FROM admin_recycle_bin WHERE entity_type = 'order' AND entity_id = ? AND restored_at IS NULL", [req.params.id]);
  if (activeArchive[0]) return res.status(409).json({ message: 'This order is already in the recycle bin.' });
  await db.query(
    "INSERT INTO admin_recycle_bin (entity_type, entity_id, record_snapshot, archived_by) VALUES ('order', ?, ?, ?)",
    [req.params.id, JSON.stringify(rows[0]), req.user.user_id]
  );
  res.json({ message: 'Order moved to the recycle bin.' });
}));

router.get('/recycle-bin', asyncHandler(async (req, res) => {
  const type = req.query.type;
  if (!['order', 'customer'].includes(type)) return res.status(400).json({ message: 'Choose an order or customer recycle bin.' });
  const [rows] = await db.query(
    `SELECT rb.archive_id, rb.entity_type, rb.entity_id, rb.archived_at, rb.record_snapshot,
      CASE WHEN rb.entity_type = 'order' THEN o.order_number ELSE u.full_name END AS record_title,
      CASE WHEN rb.entity_type = 'order' THEN o.recipient_name ELSE u.email END AS record_subtitle,
      CASE WHEN rb.entity_type = 'order' THEN o.total_amount ELSE NULL END AS total_amount
     FROM admin_recycle_bin rb
     LEFT JOIN orders o ON rb.entity_type = 'order' AND o.order_id = rb.entity_id
     LEFT JOIN users u ON rb.entity_type = 'customer' AND u.user_id = rb.entity_id
     WHERE rb.entity_type = ? AND rb.restored_at IS NULL
     ORDER BY rb.archived_at DESC`, [type]
  );
  res.json(rows);
}));

router.post('/recycle-bin/:archiveId/restore', asyncHandler(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query('SELECT * FROM admin_recycle_bin WHERE archive_id = ? AND restored_at IS NULL FOR UPDATE', [req.params.archiveId]);
    const archive = rows[0];
    if (!archive) { await connection.rollback(); return res.status(404).json({ message: 'Recycle bin record not found.' }); }
    if (archive.entity_type === 'customer') {
      let snapshot = archive.record_snapshot || {};
      if (typeof snapshot === 'string') { try { snapshot = JSON.parse(snapshot); } catch { snapshot = {}; } }
      await connection.query("UPDATE users SET account_status = ? WHERE user_id = ? AND role = 'customer'", [snapshot.account_status === 'inactive' ? 'inactive' : 'active', archive.entity_id]);
    }
    await connection.query('UPDATE admin_recycle_bin SET restored_at = CURRENT_TIMESTAMP WHERE archive_id = ?', [archive.archive_id]);
    await connection.commit();
    res.json({ message: 'Record restored.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));

router.patch('/orders/:id/status', asyncHandler(async (req, res) => {
  const allowed = ['pending', 'confirmed', 'processing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled'];
  const nextStatus = req.body.order_status;
  if (!allowed.includes(nextStatus)) return res.status(400).json({ message: 'Invalid order status.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query('SELECT * FROM orders WHERE order_id = ? FOR UPDATE', [req.params.id]);
    const order = rows[0];
    if (!order) { await connection.rollback(); return res.status(404).json({ message: 'Order not found.' }); }
    const oldStatus = order.order_status;
    const flow = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['processing', 'cancelled'],
      processing: order.delivery_method === 'store_pickup' ? ['ready_for_pickup', 'cancelled'] : ['shipped', 'cancelled'],
      shipped: ['delivered', 'cancelled'],
      ready_for_pickup: ['delivered', 'cancelled'],
      delivered: [], cancelled: []
    };
    if (oldStatus !== nextStatus && !flow[oldStatus].includes(nextStatus) && !(req.body.allow_correction === true && oldStatus !== 'cancelled' && nextStatus !== 'cancelled')) {
      await connection.rollback();
      return res.status(400).json({ message: `Cannot change an order from "${oldStatus}" to "${nextStatus}".` });
    }
    if (oldStatus === 'cancelled' && nextStatus !== 'cancelled') { await connection.rollback(); return res.status(400).json({ message: 'Cancelled orders cannot be reopened.' }); }
    if (oldStatus !== 'cancelled' && nextStatus === 'cancelled') {
      const [items] = await connection.query('SELECT variant_id, quantity FROM order_items WHERE order_id = ?', [order.order_id]);
      for (const item of items) if (item.variant_id) await connection.query('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE variant_id = ?', [item.quantity, item.variant_id]);
    }
    await connection.query('UPDATE orders SET order_status = ? WHERE order_id = ?', [nextStatus, order.order_id]);
    await connection.query('INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, remarks) VALUES (?, ?, ?, ?, ?)', [order.order_id, oldStatus, nextStatus, req.user.user_id, req.body.remarks || 'Updated by administrator.']);
    await connection.commit();
    if (oldStatus !== nextStatus) sendOrderNotification(order.order_id, nextStatus).catch((error) => console.error('Order status email failed:', error.message));
    res.json({ message: 'Order status updated.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));

router.patch('/orders/:id/payment', asyncHandler(async (req, res) => {
  const status = req.body.payment_status;
  if (!['pending', 'paid', 'failed', 'refunded'].includes(status)) return res.status(400).json({ message: 'Invalid payment status.' });
  const [[ord]] = await db.query('SELECT order_status FROM orders WHERE order_id = ?', [req.params.id]).then(([r]) => [r]);
  if (!ord) return res.status(404).json({ message: 'Order not found.' });
  if (ord.order_status === 'cancelled' && status === 'paid') return res.status(400).json({ message: 'A cancelled order cannot be marked as paid.' });
  const [result] = await db.query('UPDATE payments SET payment_status = ?, paid_at = ? WHERE order_id = ?', [status, status === 'paid' ? new Date() : null, req.params.id]);
  if (result.affectedRows && status === 'paid') {
    const [orders] = await db.query('SELECT order_id FROM orders WHERE order_id = ?', [req.params.id]);
    if (orders[0]) sendOrderNotification(orders[0].order_id, 'payment_successful').catch((error) => console.error('Payment email failed:', error.message));
  }
  res.json({ message: 'Payment status updated.' });
}));

router.get('/customers', asyncHandler(async (_req, res) => {
  const [rows] = await db.query(
    `SELECT u.user_id, u.full_name, u.email, u.phone, u.account_status, u.created_at,
      u.address_region, u.address_province, u.address_city, u.address_barangay, u.address_street_address,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.user_id) AS order_count
     FROM users u WHERE u.role = 'customer'
       AND NOT EXISTS (SELECT 1 FROM admin_recycle_bin rb WHERE rb.entity_type = 'customer' AND rb.entity_id = u.user_id AND rb.restored_at IS NULL)
     ORDER BY u.created_at DESC, u.user_id DESC`
  );
  res.json(rows);
}));
router.get('/customers/:id', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT user_id, full_name, email, phone, account_status, created_at, address_region,
      address_region_code, address_province, address_province_code, address_city, address_city_code,
      address_barangay, address_barangay_code, address_street_address, address_postal_code
     FROM users WHERE user_id = ? AND role = 'customer'`, [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Customer not found.' });
  const [orders] = await db.query('SELECT order_id, order_number, order_status, total_amount, order_date FROM orders WHERE user_id = ? ORDER BY order_date DESC LIMIT 10', [req.params.id]);
  res.json({ customer: rows[0], orders });
}));
router.patch('/customers/:id/status', asyncHandler(async (req, res) => {
  const status = req.body.account_status;
  if (!['active', 'inactive'].includes(status)) return res.status(400).json({ message: 'Invalid account status.' });
  const [result] = await db.query("UPDATE users SET account_status = ? WHERE user_id = ? AND role = 'customer'", [status, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Customer not found.' });
  res.json({ message: 'Customer account updated.' });
}));
router.delete('/customers/:id', asyncHandler(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query("SELECT user_id, full_name, email, account_status FROM users WHERE user_id = ? AND role = 'customer' FOR UPDATE", [req.params.id]);
    const customer = rows[0];
    if (!customer) { await connection.rollback(); return res.status(404).json({ message: 'Customer not found.' }); }
    const [existing] = await connection.query("SELECT archive_id FROM admin_recycle_bin WHERE entity_type = 'customer' AND entity_id = ? AND restored_at IS NULL", [req.params.id]);
    if (existing[0]) { await connection.rollback(); return res.status(409).json({ message: 'This customer is already in the recycle bin.' }); }
    await connection.query(
      "INSERT INTO admin_recycle_bin (entity_type, entity_id, record_snapshot, archived_by) VALUES ('customer', ?, ?, ?)",
      [req.params.id, JSON.stringify({ full_name: customer.full_name, email: customer.email, account_status: customer.account_status }), req.user.user_id]
    );
    await connection.query("UPDATE users SET account_status = 'inactive' WHERE user_id = ?", [req.params.id]);
    await connection.commit();
    res.json({ message: 'Customer moved to the recycle bin.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));

router.get('/admins', requireSuperAdmin, asyncHandler(async (_req, res) => {
  const [rows] = await db.query("SELECT user_id, full_name, email, phone, role, account_status, created_at FROM users WHERE role IN ('admin', 'super_admin') ORDER BY created_at");
  res.json(rows);
}));
router.post('/admins', requireSuperAdmin, asyncHandler(async (req, res) => {
  const name = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return res.status(400).json({ message: 'Enter a valid name/email and a password with at least 8 characters.' });
  const [existing] = await db.query('SELECT user_id FROM users WHERE email = ?', [email]);
  if (existing.length) return res.status(409).json({ message: 'Email is already in use.' });
  const hash = await bcrypt.hash(password, 12);
  await db.query("INSERT INTO users (full_name, email, password_hash, role, account_status) VALUES (?, ?, ?, 'admin', 'active')", [name, email, hash]);
  res.status(201).json({ message: 'Admin account created.' });
}));
router.patch('/admins/:id/status', requireSuperAdmin, asyncHandler(async (req, res) => {
  const status = req.body.account_status;
  if (!['active', 'inactive'].includes(status)) return res.status(400).json({ message: 'Invalid account status.' });
  if (Number(req.params.id) === req.user.user_id) return res.status(400).json({ message: 'You cannot deactivate your own account.' });
  await db.query("UPDATE users SET account_status = ? WHERE user_id = ? AND role = 'admin'", [status, req.params.id]);
  res.json({ message: 'Admin account updated.' });
}));

module.exports = router;
