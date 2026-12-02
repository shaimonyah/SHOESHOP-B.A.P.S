const jwt = require('jsonwebtoken');
const db = require('../config/db');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in to continue.' });

  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); }
  catch (_error) { return res.status(401).json({ message: 'Your session has expired. Please log in again.' }); }
  try {
    // Always trust the database for role/status so deactivated or demoted users lose access immediately.
    const [rows] = await db.query('SELECT user_id, role, account_status FROM users WHERE user_id = ? LIMIT 1', [payload.user_id]);
    if (!rows[0] || rows[0].account_status !== 'active') return res.status(401).json({ message: 'Your account is inactive. Please contact the shop.' });
    req.user = { ...payload, role: rows[0].role };
    next();
  } catch (error) { next(error); }
}

function requireAdmin(req, res, next) {
  if (!req.user || !['admin', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Administrator access is required.' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'Only the Super Admin can do this.' });
  }
  next();
}

module.exports = { authenticate, requireAdmin, requireSuperAdmin };
