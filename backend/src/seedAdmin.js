require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./config/db');

(async () => {
  try {
    const [categoryRows] = await db.query('SELECT category_id FROM categories LIMIT 1');
    if (!categoryRows.length) {
      const starterCategories = [
        ...['Men', 'Women', 'Unisex'].flatMap((g) => ['Sneakers', 'Sandals', 'Flats', 'Formal Shoes', 'Running Shoes'].map((t) => [g, t]))
      ];
      for (const [gender, categoryName] of starterCategories) {
        await db.query('INSERT INTO categories (gender, category_name, is_active) VALUES (?, ?, 1)', [gender, categoryName]);
      }
      console.log('Starter shoe categories created because the categories table was empty.');
    }

    const [rows] = await db.query("SELECT user_id FROM users WHERE role IN ('admin', 'super_admin') LIMIT 1");
    if (rows.length) {
      console.log('An admin account already exists. No account was created.');
      return;
    }

    // No default credentials are ever invented. Without values in .env, nothing is created.
    const name = process.env.INITIAL_ADMIN_NAME;
    const email = (process.env.INITIAL_ADMIN_EMAIL || '').toLowerCase();
    const password = process.env.INITIAL_ADMIN_PASSWORD;
    if (!name || !email || !password || password.length < 8) {
      console.log('No admin exists yet and INITIAL_ADMIN_* is not set in backend/.env. Run "npm run admin:reset" in the backend folder to create one.');
      return;
    }
    const hash = await bcrypt.hash(password, 12);
    await db.query(
      "INSERT INTO users (full_name, email, password_hash, role, account_status) VALUES (?, ?, ?, 'super_admin', 'active')",
      [name, email, hash]
    );
    console.log(`Initial super admin created: ${email}`);
  } catch (error) {
    console.error('Could not create the initial admin:', error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
