require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const db = require('./src/config/db');

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/health', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT DATABASE() AS database_name');
    res.json({ success: true, api: 'B.A.P.S. Shoe Shop API', database: rows[0].database_name });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database connection failed.', detail: process.env.NODE_ENV === 'development' ? error.message : undefined });
  }
});

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/products', require('./src/routes/products'));
app.use('/api/cart', require('./src/routes/cart'));
app.use('/api/orders', require('./src/routes/orders'));
app.use('/api/admin', require('./src/routes/admin'));

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with the same unique value already exists.' });
  if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'The selected category, product, or related record does not exist.' });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Image must be 4 MB or smaller.' });
  if (error.message === 'Only JPG, PNG, WEBP, or GIF images are allowed.') return res.status(400).json({ message: error.message });
  res.status(500).json({ message: process.env.NODE_ENV === 'development' ? error.message : 'An unexpected server error occurred.' });
});

const port = Number(process.env.PORT || 5000);
app.listen(port, async () => {
  console.log(`B.A.P.S. Shoe Shop API running at http://localhost:${port}`);
  try {
    const [rows] = await db.query('SELECT DATABASE() AS database_name');
    console.log(`Connected to MySQL database: ${rows[0].database_name}`);
  } catch (error) {
    console.error('MySQL connection check failed:', error.message);
    console.error('Check the DB settings in backend/.env and make sure MySQL is running.');
  }
});
