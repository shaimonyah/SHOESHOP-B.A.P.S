# Changes in this update

## Backend
- Auto SKU (`BAPS-0012-40-BLK`) generated in the backend; manual SKU removed. Duplicate size/color gives a clear message.
- Login token now holds only user id + role; every request re-checks the database (deactivated/demoted users lose access immediately).
- New `PUT /api/auth/profile`; `/api/auth/me` returns the saved address (10 `address_*` columns).
- Orders save the PSGC codes (`region_code`, `province_code`, `city_code`, `barangay_code`).
- Cart sync: `replace` option for checkout, and over-stock quantities are capped instead of dropped.
- Admin Accounts routes are Super Admin only (backend). Order status transitions are validated. Cancelled orders cannot be marked paid. ID/price validation added. Upload extension comes from the verified image type.
- `npm run admin:reset` – safe admin create/reset. Seed no longer invents a default password.

## Frontend
- Cascading PSGC dropdowns (Region > Province > City/Municipality > Barangay) with reset of child values; NCR (no province) handled.
- Profile page, checkout prefill, saved vs different address, guest-cart merge on login/register.
- Admin: own header (B.A.P.S. + Sign Out), no customer navigation, Search + Add buttons on Products and Inventory, forms appear only after Add, Admin Accounts menu only for Super Admin, size/color/shoe-type dropdowns.

## Packaging
- Real `.env` files removed; `.env.example` added to backend and frontend. Database SQL is a separate file.

## Update: Categories merged into Products
- Removed the separate **Categories** menu and page.
- Products > Add/Edit product: the Category dropdown now has "+ Add new category…". Choose gender and shoe type there; the category is created (or re-activated if it already existed) when the product is saved.
- Backend category routes are unchanged.

## Update: code organization
- The single 64 KB `App.jsx` was split into `components/`, `pages/`, `pages/admin/` and `utils/`. `App.jsx` now only lists the routes. The behavior was not changed.
- Footer, Notice, Admin title, product grid and page container use Tailwind CSS classes. Most page styling remains in the existing `styles.css`.

## Update: supplied database schema and product/order fixes
- Added the exact 11-table `bapsshop` schema to `database/bapsshop_schema.sql`.
- Confirmed by code review that the backend queries use the supplied table and column names. No changes are needed to the original 11 tables.
- The Store Settings page requires the additional `store_settings` table. Run `backend/migrations/001_store_settings.sql` once; the database then contains 12 tables.
- Product creation now saves the product and all selected size/color combinations in one transaction, so a failed variant insert does not leave an incomplete product record.
- New product creation respects the selected Active/Inactive status.
- Product detail now checks that its category is active, so archived categories cannot be opened through an old direct product link.
- Pickup orders display “Picked up” at the final timeline step.
- Admin status updates use the normal order flow by default. An out-of-sequence update is treated as an explicit correction and requires its own confirmation.
- Replaced a few generic fallback messages with plain wording.


## Admin record management update
- Category delete now permanently removes an unused category. If products still use it, the admin receives a message to move those products first. Old inactive categories without products are cleaned up by migration 002.
- Orders & Payments now supports search, date filtering, pagination, detailed order/waybill view, customer contact and delivery address, item/payment details, status history, and a recycle bin with restore.
- Customers now supports search, pagination, customer profile/order history, moving a customer to the recycle bin, and restoring the original account status.
- The customer-facing My Orders page shows dated status updates from `order_status_history`.
- Store contact details entered in Store Settings are displayed in the website footer.
- Inventory functionality was left unchanged.
- Run `backend/migrations/002_admin_recycle_bin.sql` once after migration 001.
