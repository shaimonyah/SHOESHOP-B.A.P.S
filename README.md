<<<<<<< HEAD
# B.A.P.S. Shoe Shop

Online shoe store (capstone). React + Vite (frontend) · Node.js + Express (backend) · MySQL 8 (database `bapsshop`).

```
BAPS-Shoe-Shop/
  backend/                      -> API server (put backend/.env here)
    server.js                   starts the server
    src/config, middleware, routes, services, utils.js
  frontend/                     -> website (put frontend/.env here)
    src/
      App.jsx                   route list only
      api.js                    Axios setup
      store/                    Zustand stores (auth, cart)
      components/               shared pieces (Header, Footer, Shell, AddressSelect, ...)
      pages/                    customer pages (Home, Shop, Cart, Checkout, Profile, ...)
      pages/admin/              admin pages (Products, Inventory, Orders, ...)
      utils/                    helpers, constants, guest-cart merge
```
The supplied 11-table database schema is included at `database/bapsshop_schema.sql`. Store Settings and the admin recycle bin use separate, additional migrations in `backend/migrations/`.

---
## Part A. Install the programs (one time per laptop)
1. **Node.js 20 or newer** – https://nodejs.org (choose LTS). Check in VS Code Terminal: `node -v`
2. **MySQL Server 8.0+ and MySQL Workbench** – https://dev.mysql.com/downloads/ . Remember the **root password** you create.
3. **VS Code** – https://code.visualstudio.com

## Part B. Run the system
Open the `BAPS-Shoe-Shop` folder in VS Code, then open the Terminal (Terminal > New Terminal).

**Step 1 – Install packages (needs internet):**
```
npm run setup
```
**Step 2 – Create the two `.env` files.** They are secret files and are not included in the ZIP.
- Copy `backend/.env.example` and rename the copy to `backend/.env` (same folder). Fill in `DB_PASSWORD` (your MySQL root password) and `JWT_SECRET`.
  Make a JWT secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- Copy `frontend/.env.example` and rename the copy to `frontend/.env`. The default value works locally.

**Step 3 – Prepare the database.** For a new installation, open `database/bapsshop_schema.sql` in MySQL Workbench and run it to create the original 11 tables. For an existing database that already has those tables, do not drop or recreate it. Then run `backend/migrations/001_store_settings.sql` once to add `store_settings`, followed by `backend/migrations/002_admin_recycle_bin.sql` once to add the restore feature. The second migration also removes old inactive categories only when they are not linked to any product. It keeps categories that still have products. The original 11 tables are not rebuilt. Finally, create/reset your admin (Part E).

**Step 4 – Start everything:**
```
npm run dev
```
- Website: http://localhost:5173
- API health check: http://localhost:5000/api/health (must show `"success": true` and `"database": "bapsshop"`)

Stop with `Ctrl + C`.

---
## Part C. Move your database to another laptop (export from the FIRST laptop)
Use this so your **products, users and orders** go with you.
1. Open **MySQL Workbench** and connect to your local MySQL.
2. Menu **Server > Data Export**.
3. Tick the schema **bapsshop** (the original 11 tables, plus `store_settings` if its migration has already been run).
4. Choose **Export to Self-Contained File**, pick a path such as `Documents\bapsshop_full_export.sql`.
5. Tick **Include Create Schema**. Leave "Dump Structure and Data" selected.
6. Under Advanced Options keep the default (it includes primary keys, foreign keys, indexes and ENUM values automatically). Click **Start Export**.
7. Copy `bapsshop_full_export.sql` to the new laptop (flash drive / Drive).
Also copy the folder `backend/uploads/` – it holds product images (the database only stores their file names).

## Part D. Import on the NEW laptop (do not assume a database exists)
1. Install MySQL Server + Workbench (Part A) and connect in Workbench.
2. Menu **Server > Data Import**.
3. Choose **Import from Self-Contained File** and select `bapsshop_full_export.sql`.
4. Click **Start Import**. (The file creates the `bapsshop` database itself because of "Include Create Schema".)
5. Click the refresh icon in the Navigator. You should see 11 tables before the Store Settings migration, or 12 tables after it.
6. Paste the copied `uploads` folder contents into `backend/uploads/`.

**For a brand-new, empty database:** in Workbench use **File > Open SQL Script**, open `database/bapsshop_schema.sql`, and click the lightning icon. It creates the database and original 11 tables. Then run `backend/migrations/001_store_settings.sql` once to add the Store Settings table, followed by `backend/migrations/002_admin_recycle_bin.sql` once to add the admin recycle bin and safely clean up unused inactive categories.

## Part E. Admin account (safe create / reset)
No default admin password exists. In the VS Code Terminal:
```
cd backend
npm run admin:reset
```
It asks for an email, name (only if new) and a password. It creates a **Super Admin**, or if the email already exists it resets that account's password, sets status to `active` and role to `super_admin`. It never deletes users or other data. Then sign in on the website at `/login` with that email and password. Admin pages open at `/admin`.

**Why the old admin login could say "incorrect email/password or inactive account":** that message appears when the email is not found, the password hash does not match, or `account_status` is not `active`. The old seed script created an admin only when none existed, so if your database already had an admin row with a different email or password, the `.env` values were ignored. `npm run admin:reset` fixes all three cases. If it still fails, the database in `backend/.env` is probably a different database than the one you are checking in Workbench – open http://localhost:5000/api/health to see which database the API uses.

---
## Features
- Guests browse and add to cart (cart saved in browser Local Storage). Login/registration is asked at checkout. After login the guest cart is merged with the account cart.
- Profile page: name, email, phone, saved address (Region > Province > City/Municipality > Barangay, PSGC codes saved) and password.
- Checkout fills saved info automatically; a different address can be used without changing the profile.
- Delivery or Store Pickup; COD or Online Payment (GCash / bank transfer **reference number**, manual verification by admin).
- Order flow: Pending > Confirmed > Processing > Shipped > Delivered (store pickup: Processing > Ready for pickup > Delivered). Cancel is possible before delivery.
- SKU and order numbers are generated by the backend. New products and their selected size/color variants are saved together in one database transaction.
- Admin: Overview, Products (categories are chosen or added inside Add product), Inventory, Orders & Payments, Customers, Admin Accounts (Super Admin only, enforced in the backend), Store Settings.

## Notes
- The address lists come live from the free PSGC API (https://psgc.gitlab.io/api), so the browser needs internet while choosing an address.
- Never share or upload your `.env` files.
- See `CHANGES.md` for what changed and `docs/TESTING-CHECKLIST.md` for manual tests.
=======
# B.A.P.S-Shoe-Shop
>>>>>>> ba53681e9282b758fd3bf20f7ad20f730c4a6028
