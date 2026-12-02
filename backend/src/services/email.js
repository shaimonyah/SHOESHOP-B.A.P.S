const nodemailer = require('nodemailer');
const db = require('../config/db');

let transporter;
function getTransporter() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD }
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const mailer = getTransporter();
  if (!mailer) {
    console.warn('Email not sent: configure GMAIL_USER and GMAIL_APP_PASSWORD in backend/.env');
    return { sent: false, reason: 'Email is not configured.' };
  }
  await mailer.sendMail({ from: `B.A.P.S. Shoe Shop <${process.env.GMAIL_USER}>`, to, subject, text, html });
  return { sent: true };
}

const labels = {
  order_placed: ['We received your order', 'Your order has been received and is now pending confirmation.'],
  payment_successful: ['Payment received', 'Your payment has been marked as paid.'],
  confirmed: ['Your order is confirmed', 'Your order has been confirmed by B.A.P.S. Shoe Shop.'],
  processing: ['Your order is being prepared', 'We are preparing your order.'],
  shipped: ['Your order has been shipped', 'Your order is on its way.'],
  ready_for_pickup: ['Your order is ready for pickup', 'Your order is ready for collection at the store.'],
  delivered: ['Your order has been delivered', 'Your order has been marked as delivered. Thank you for shopping with us!'],
  cancelled: ['Your order was cancelled', 'Your order has been cancelled. If you have questions, please contact the shop.']
};

async function sendOrderNotification(orderId, type) {
  const [rows] = await db.query(
    `SELECT o.order_number, o.total_amount, o.recipient_name, u.email
     FROM orders o JOIN users u ON u.user_id = o.user_id WHERE o.order_id = ? LIMIT 1`, [orderId]
  );
  if (!rows[0] || !labels[type]) return;
  const order = rows[0];
  await db.query(
    `INSERT IGNORE INTO email_notifications (order_id, recipient_email, notification_type, send_status)
     VALUES (?, ?, ?, 'pending')`, [orderId, order.email, type]
  );
  const [existingNotice] = await db.query(
    'SELECT send_status FROM email_notifications WHERE order_id = ? AND notification_type = ? LIMIT 1', [orderId, type]
  );
  if (!existingNotice[0] || existingNotice[0].send_status === 'sent') return;
  const [items] = await db.query(
    'SELECT product_name, size, color, quantity, subtotal FROM order_items WHERE order_id = ?', [orderId]
  );
  const [subjectLine, message] = labels[type];
  const itemLines = items.map((i) => `- ${i.product_name} | Size ${i.size} | ${i.color} | Qty ${i.quantity} | PHP ${Number(i.subtotal).toFixed(2)}`).join('\n');
  const text = `Hello ${order.recipient_name},\n\n${message}\n\nOrder: ${order.order_number}\nItems:\n${itemLines}\nTotal: PHP ${Number(order.total_amount).toFixed(2)}\n\nThank you,\nB.A.P.S. Shoe Shop`;
  try {
    const result = await sendEmail({ to: order.email, subject: `${subjectLine} · ${order.order_number}`, text });
    await db.query(
      'UPDATE email_notifications SET send_status = ?, sent_at = ?, error_message = ? WHERE order_id = ? AND notification_type = ?',
      [result.sent ? 'sent' : 'failed', result.sent ? new Date() : null, result.sent ? null : result.reason, orderId, type]
    );
  } catch (error) {
    await db.query(
      'UPDATE email_notifications SET send_status = \'failed\', error_message = ? WHERE order_id = ? AND notification_type = ?',
      [String(error.message).slice(0, 60000), orderId, type]
    );
    console.error(`Email notification failed for order ${order.order_number}:`, error.message);
  }
}

module.exports = { sendEmail, sendOrderNotification };
