const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendEmail } = require('../services/email');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils');
const router = express.Router();

const ADDRESS_FIELDS = ['address_region', 'address_region_code', 'address_province', 'address_province_code', 'address_city', 'address_city_code', 'address_barangay', 'address_barangay_code', 'address_street_address', 'address_postal_code'];

function publicUser(row) {
  const user = { user_id: row.user_id, full_name: row.full_name, email: row.email, phone: row.phone, role: row.role };
  for (const f of ADDRESS_FIELDS) user[f] = row[f] ?? null;
  return user;
}
// The token only carries the id and role; everything else is read from the database.
const signToken = (user) => jwt.sign({ user_id: user.user_id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });

router.post('/register', asyncHandler(async (req, res) => {
  const fullName = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const phone = String(req.body.phone || '').trim() || null;

  if (fullName.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    return res.status(400).json({ message: 'Enter a valid name and email. Password must be at least 8 characters.' });
  }
  const [existing] = await db.query('SELECT user_id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length) return res.status(409).json({ message: 'That email is already registered.' });

  const hash = await bcrypt.hash(password, 12);
  const [result] = await db.query(
    "INSERT INTO users (full_name, email, password_hash, phone, role, account_status) VALUES (?, ?, ?, ?, 'customer', 'active')",
    [fullName, email, hash, phone]
  );
  const user = publicUser({ user_id: result.insertId, full_name: fullName, email, phone, role: 'customer' });
  const token = signToken(user);
  // Welcome email is sent directly; the supplied email_notifications enum is order-only.
  sendEmail({ to: email, subject: 'Welcome to B.A.P.S. Shoe Shop', text: `Hello ${fullName},\n\nWelcome to B.A.P.S. Shoe Shop! Your account has been created successfully. You can now save your details and track your orders.\n\nThank you,\nB.A.P.S. Shoe Shop` }).catch((error) => console.error('Welcome email failed:', error.message));
  res.status(201).json({ token, user });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const [rows] = await db.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  const userRow = rows[0];
  if (!userRow || userRow.account_status !== 'active' || !(await bcrypt.compare(password, userRow.password_hash))) {
    return res.status(401).json({ message: 'Incorrect email or password, or your account is inactive.' });
  }
  const user = publicUser(userRow);
  const token = signToken(user);
  res.json({ token, user });
}));



router.post('/forgot-password', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
  const [rows] = await db.query('SELECT user_id, full_name, email FROM users WHERE email = ? AND account_status = \'active\' LIMIT 1', [email]);
  // Always return the same message so the endpoint does not reveal registered emails.
  const message = 'If this email is registered, a password reset link will be sent.';
  if (!rows[0]) return res.json({ message });
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expires = new Date(Date.now() + 30 * 60 * 1000);
  await db.query('UPDATE users SET password_reset_token_hash = ?, password_reset_expires_at = ? WHERE user_id = ?', [tokenHash, expires, rows[0].user_id]);
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${rawToken}`;
  try {
    await sendEmail({ to: email, subject: 'Reset your B.A.P.S. Shoe Shop password', text: `Hello ${rows[0].full_name},\n\nWe received a request to reset your password. Use this link within 30 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.\n\nB.A.P.S. Shoe Shop` });
  } catch (error) { console.error('Password reset email failed:', error.message); }
  res.json({ message });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const token = String(req.body.token || '');
  const newPassword = String(req.body.new_password || '');
  if (token.length < 32 || newPassword.length < 8) return res.status(400).json({ message: 'Use a valid reset link and a password with at least 8 characters.' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const [rows] = await db.query('SELECT user_id FROM users WHERE password_reset_token_hash = ? AND password_reset_expires_at > NOW() LIMIT 1', [tokenHash]);
  if (!rows[0]) return res.status(400).json({ message: 'This password reset link is invalid or expired. Request a new one.' });
  const hash = await bcrypt.hash(newPassword, 12);
  await db.query('UPDATE users SET password_hash = ?, password_reset_token_hash = NULL, password_reset_expires_at = NULL WHERE user_id = ?', [hash, rows[0].user_id]);
  res.json({ message: 'Your password has been reset. You can now sign in.' });
}));

router.post('/change-password', authenticate, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.current_password || '');
  const newPassword = String(req.body.new_password || '');
  if (newPassword.length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters.' });
  const [rows] = await db.query('SELECT password_hash FROM users WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    return res.status(400).json({ message: 'Current password is incorrect.' });
  }
  const hash = await bcrypt.hash(newPassword, 12);
  await db.query('UPDATE users SET password_hash = ?, password_reset_token_hash = NULL, password_reset_expires_at = NULL WHERE user_id = ?', [hash, req.user.user_id]);
  res.json({ message: 'Password changed successfully.' });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    'SELECT * FROM users WHERE user_id = ? LIMIT 1',
    [req.user.user_id]
  );
  if (!rows[0] || rows[0].account_status !== 'active') return res.status(401).json({ message: 'Account is unavailable.' });
  res.json({ user: publicUser(rows[0]) });
}));

router.put('/profile', authenticate, asyncHandler(async (req, res) => {
  const fullName = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim() || null;
  if (fullName.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid name and email.' });
  const [taken] = await db.query('SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1', [email, req.user.user_id]);
  if (taken.length) return res.status(409).json({ message: 'That email is already used by another account.' });
  // Address is optional, but if one part is chosen the location codes must come with it.
  const address = {};
  for (const f of ADDRESS_FIELDS) address[f] = String(req.body[f] ?? '').trim() || null;
  await db.query(
    `UPDATE users SET full_name = ?, email = ?, phone = ?, ${ADDRESS_FIELDS.map((f) => `${f} = ?`).join(', ')} WHERE user_id = ?`,
    [fullName, email, phone, ...ADDRESS_FIELDS.map((f) => address[f]), req.user.user_id]
  );
  const [rows] = await db.query('SELECT * FROM users WHERE user_id = ? LIMIT 1', [req.user.user_id]);
  res.json({ message: 'Profile saved.', user: publicUser(rows[0]) });
}));

module.exports = router;
