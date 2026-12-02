// Safe admin setup / password reset. It NEVER deletes users or touches any other table.
// Run from the backend folder:  npm run admin:reset
require('dotenv').config();
const readline = require('readline');
const bcrypt = require('bcryptjs');
const db = require('./config/db');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

(async () => {
  try {
    console.log('\nB.A.P.S. Shoe Shop - create or reset a Super Admin account');
    console.log('(No users are deleted. Only the account you enter below is created or updated.)\n');
    const email = String(await ask('Admin email: ')).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('That is not a valid email address.');
    const [rows] = await db.query('SELECT user_id, full_name, role, account_status FROM users WHERE email = ? LIMIT 1', [email]);
    const existing = rows[0];
    let name = existing ? existing.full_name : String(await ask('Full name: ')).trim();
    if (name.length < 2) throw new Error('Full name is required.');
    if (existing) console.log(`\nFound existing account "${existing.full_name}" (role: ${existing.role}, status: ${existing.account_status}).`);
    const password = String(await ask('New password (at least 8 characters): '));
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    const confirm = String(await ask('Type the same password again: '));
    if (confirm !== password) throw new Error('The two passwords do not match.');
    if (existing && existing.role === 'customer') {
      const ok = String(await ask('This email belongs to a CUSTOMER. Turn it into a Super Admin? (yes/no): ')).trim().toLowerCase();
      if (ok !== 'yes') throw new Error('Cancelled. Nothing was changed.');
    }
    const hash = await bcrypt.hash(password, 12);
    if (existing) {
      await db.query("UPDATE users SET password_hash = ?, role = 'super_admin', account_status = 'active', password_reset_token_hash = NULL, password_reset_expires_at = NULL WHERE user_id = ?", [hash, existing.user_id]);
      console.log('\nDone. Existing account updated: password changed, role = super_admin, status = active.');
    } else {
      await db.query("INSERT INTO users (full_name, email, password_hash, role, account_status) VALUES (?, ?, ?, 'super_admin', 'active')", [name, email, hash]);
      console.log('\nDone. New Super Admin account created.');
    }
    console.log(`You can now sign in at the website with: ${email}`);
  } catch (error) {
    console.error('\nNot done:', error.message);
    process.exitCode = 1;
  } finally { rl.close(); await db.end(); }
})();
