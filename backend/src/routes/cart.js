const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils');
const router = express.Router();
router.use(authenticate);

async function getOrCreateCart(userId, connection = db) {
  const [carts] = await connection.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1', [userId]);
  if (carts[0]) return carts[0].cart_id;
  const [result] = await connection.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
  return result.insertId;
}

router.get('/', asyncHandler(async (req, res) => {
  const [cartRows] = await db.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  if (!cartRows[0]) return res.json([]);
  const [items] = await db.query(
    `SELECT ci.cart_item_id, ci.variant_id, ci.quantity, pv.size, pv.color, pv.stock_quantity,
      p.product_id, p.product_name, p.price, p.image_url
     FROM cart_items ci JOIN product_variants pv ON pv.variant_id = ci.variant_id
     JOIN products p ON p.product_id = pv.product_id WHERE ci.cart_id = ? ORDER BY ci.cart_item_id DESC`,
    [cartRows[0].cart_id]
  );
  res.json(items);
}));

router.post('/sync', asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const cartId = await getOrCreateCart(req.user.user_id, connection);
    // replace=true makes the account cart exactly match the browser cart (used right before checkout).
    if (req.body.replace === true) await connection.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    for (const item of items) {
      const variantId = Number(item.variant_id);
      const wanted = Math.max(1, Math.min(99, Number(item.quantity) || 1));
      const [variants] = await connection.query(
        `SELECT pv.variant_id, pv.stock_quantity FROM product_variants pv JOIN products p ON p.product_id = pv.product_id
         WHERE pv.variant_id = ? AND pv.is_active = 1 AND p.product_status = 'active' FOR UPDATE`, [variantId]
      );
      if (!variants[0] || variants[0].stock_quantity < 1) continue;
      const quantity = Math.min(wanted, variants[0].stock_quantity); // never more than what is in stock
      await connection.query(
        `INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = LEAST(GREATEST(quantity, VALUES(quantity)), ?)`,
        [cartId, variantId, quantity, variants[0].stock_quantity]
      );
    }
    await connection.commit();
    res.json({ message: 'Guest cart synced.', cart_id: cartId });
  } catch (error) {
    await connection.rollback(); throw error;
  } finally { connection.release(); }
}));

router.put('/:variantId', asyncHandler(async (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ message: 'Quantity must be at least 1.' });
  const [cartRows] = await db.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  if (!cartRows[0]) return res.status(404).json({ message: 'Cart item not found.' });
  const [variants] = await db.query('SELECT stock_quantity FROM product_variants WHERE variant_id = ? AND is_active = 1', [req.params.variantId]);
  if (!variants[0]) return res.status(404).json({ message: 'Shoe variant is unavailable.' });
  if (quantity > variants[0].stock_quantity) return res.status(400).json({ message: `Only ${variants[0].stock_quantity} item(s) are available.` });
  await db.query('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND variant_id = ?', [quantity, cartRows[0].cart_id, req.params.variantId]);
  res.json({ message: 'Cart updated.' });
}));

router.delete('/:variantId', asyncHandler(async (req, res) => {
  const [cartRows] = await db.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  if (cartRows[0]) await db.query('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?', [cartRows[0].cart_id, req.params.variantId]);
  res.json({ message: 'Item removed.' });
}));

router.delete('/', asyncHandler(async (req, res) => {
  const [cartRows] = await db.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  if (cartRows[0]) await db.query('DELETE FROM cart_items WHERE cart_id = ?', [cartRows[0].cart_id]);
  res.json({ message: 'Cart cleared.' });
}));

module.exports = router;
