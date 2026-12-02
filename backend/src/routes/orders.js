const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, makeOrderNumber } = require('../utils');
const { sendOrderNotification } = require('../services/email');
const router = express.Router();
router.use(authenticate);

router.post('/', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const recipientName = String(body.recipient_name || '').trim();
  const recipientPhone = String(body.recipient_phone || '').trim();
  const deliveryMethod = body.delivery_method;
  const paymentMethod = body.payment_method;
  const onlineType = body.online_payment_type || null;
  if (!recipientName || !recipientPhone || !['own_delivery', 'store_pickup'].includes(deliveryMethod)) {
    return res.status(400).json({ message: 'Complete the recipient details and choose a delivery method.' });
  }
  if (!['cod', 'online_payment'].includes(paymentMethod)) return res.status(400).json({ message: 'Choose a valid payment method.' });
  if (paymentMethod === 'online_payment' && !['gcash', 'bank_transfer'].includes(onlineType)) {
    return res.status(400).json({ message: 'Choose GCash or Bank Transfer for online payment.' });
  }
  if (paymentMethod === 'online_payment' && !String(body.reference_number || '').trim()) {
    return res.status(400).json({ message: 'Enter the payment reference number for online payment.' });
  }
  if (deliveryMethod === 'own_delivery' && (!body.region || !body.province || !body.city || !body.barangay || !body.street_address || !body.region_code || !body.city_code || !body.barangay_code)) {
    return res.status(400).json({ message: 'Complete the delivery address.' });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [cartRows] = await connection.query('SELECT cart_id FROM carts WHERE user_id = ? LIMIT 1 FOR UPDATE', [req.user.user_id]);
    if (!cartRows[0]) { await connection.rollback(); return res.status(400).json({ message: 'Your cart is empty.' }); }
    const [items] = await connection.query(
      `SELECT ci.variant_id, ci.quantity, pv.size, pv.color, pv.stock_quantity,
       p.product_name, p.price FROM cart_items ci
       JOIN product_variants pv ON pv.variant_id = ci.variant_id
       JOIN products p ON p.product_id = pv.product_id
       WHERE ci.cart_id = ? AND pv.is_active = 1 AND p.product_status = 'active' FOR UPDATE`,
      [cartRows[0].cart_id]
    );
    if (!items.length) { await connection.rollback(); return res.status(400).json({ message: 'Your cart is empty or contains unavailable products.' }); }
    for (const item of items) {
      if (item.quantity > item.stock_quantity) {
        await connection.rollback();
        return res.status(409).json({ message: `${item.product_name} (${item.size}, ${item.color}) has only ${item.stock_quantity} left.` });
      }
    }
    const total = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const orderNumber = makeOrderNumber();
    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_number, user_id, recipient_name, recipient_phone, delivery_method,
       region, region_code, province, province_code, city, city_code, barangay, barangay_code, street_address, postal_code, total_amount, customer_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderNumber, req.user.user_id, recipientName, recipientPhone, deliveryMethod,
       ...(deliveryMethod === 'own_delivery'
         ? [body.region, body.region_code, body.province, body.province_code || null, body.city, body.city_code, body.barangay, body.barangay_code]
         : [null, null, null, null, null, null, null, null]),
       deliveryMethod === 'own_delivery' ? body.street_address : null,
       deliveryMethod === 'own_delivery' ? (body.postal_code || null) : null,
       total, body.customer_note || null]
    );
    const orderId = orderResult.insertId;
    for (const item of items) {
      const subtotal = Number(item.price) * Number(item.quantity);
      await connection.query(
        `INSERT INTO order_items (order_id, variant_id, product_name, size, color, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.variant_id, item.product_name, item.size, item.color, item.price, item.quantity, subtotal]
      );
      // Stock is reduced exactly once, when the order is placed.
      await connection.query('UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE variant_id = ?', [item.quantity, item.variant_id]);
    }
    await connection.query(
      'INSERT INTO payments (order_id, payment_method, online_payment_type, payment_status, amount, reference_number) VALUES (?, ?, ?, ?, ?, ?)',
      [orderId, paymentMethod, paymentMethod === 'online_payment' ? onlineType : null, 'pending', total, body.reference_number || null]
    );
    await connection.query(
      "INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, remarks) VALUES (?, NULL, 'pending', ?, 'Order placed by customer.')",
      [orderId, req.user.user_id]
    );
    const [userRows] = await connection.query('SELECT email FROM users WHERE user_id = ?', [req.user.user_id]);
    if (userRows[0]) await connection.query(
      "INSERT INTO email_notifications (order_id, recipient_email, notification_type, send_status) VALUES (?, ?, 'order_placed', 'pending')",
      [orderId, userRows[0].email]
    );
    await connection.query('DELETE FROM cart_items WHERE cart_id = ?', [cartRows[0].cart_id]);
    await connection.commit();
    sendOrderNotification(orderId, 'order_placed').catch((error) => console.error('Order email failed:', error.message));
    res.status(201).json({ message: 'Order placed successfully.', order_id: orderId, order_number: orderNumber, total_amount: total });
  } catch (error) {
    await connection.rollback(); throw error;
  } finally { connection.release(); }
}));

router.get('/my', asyncHandler(async (req, res) => {
  const [orders] = await db.query(
    `SELECT o.*, pay.payment_method, pay.online_payment_type, pay.payment_status, pay.reference_number
     FROM orders o LEFT JOIN payments pay ON pay.order_id = o.order_id
     WHERE o.user_id = ? ORDER BY o.order_date DESC`, [req.user.user_id]
  );
  for (const order of orders) {
    const [items] = await db.query('SELECT product_name, size, color, unit_price, quantity, subtotal FROM order_items WHERE order_id = ?', [order.order_id]);
    const [history] = await db.query(
      'SELECT old_status, new_status, remarks, changed_at FROM order_status_history WHERE order_id = ? ORDER BY changed_at ASC, history_id ASC',
      [order.order_id]
    );
    order.items = items;
    order.history = history;
  }
  res.json(orders);
}));

router.post('/:id/cancel', asyncHandler(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [orders] = await connection.query('SELECT * FROM orders WHERE order_id = ? AND user_id = ? FOR UPDATE', [req.params.id, req.user.user_id]);
    const order = orders[0];
    if (!order) { await connection.rollback(); return res.status(404).json({ message: 'Order not found.' }); }
    if (order.order_status !== 'pending') { await connection.rollback(); return res.status(400).json({ message: 'Only pending orders can be cancelled by the customer.' }); }
    const [items] = await connection.query('SELECT variant_id, quantity FROM order_items WHERE order_id = ?', [order.order_id]);
    for (const item of items) if (item.variant_id) await connection.query('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE variant_id = ?', [item.quantity, item.variant_id]);
    await connection.query("UPDATE orders SET order_status = 'cancelled' WHERE order_id = ?", [order.order_id]);
    await connection.query("INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, remarks) VALUES (?, 'pending', 'cancelled', ?, 'Cancelled by customer.')", [order.order_id, req.user.user_id]);
    await connection.commit();
    sendOrderNotification(order.order_id, 'cancelled').catch((error) => console.error('Cancellation email failed:', error.message));
    res.json({ message: 'Order cancelled. Reserved stock has been returned.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));

module.exports = router;
