# B.A.P.S. Shoe Shop – Database and Instructor Rubric Audit

This report is based on the project source code and the exact 11-table SQL schema supplied by the user. It is a source-code/database-structure review, not proof of a successful live MySQL session, browser test, or Vercel deployment.

## 1. Database schema verification

The supplied SQL creates these 11 original tables:

1. `users`
2. `categories`
3. `products`
4. `product_variants`
5. `carts`
6. `cart_items`
7. `orders`
8. `order_items`
9. `payments`
10. `order_status_history`
11. `email_notifications`

The backend's reviewed queries use fields and enum values that are present in those tables. In particular:

- User/profile queries match the `users` name, email, password, phone, role, account status, password-reset, and Philippine address columns.
- Product and category queries match `categories.gender`, `categories.is_active`, `products.product_status`, and `products.category_id`.
- Size/color selection, inventory, SKU generation, and cart operations use `product_variants` and `cart_items`.
- Checkout writes to `orders`, `order_items`, and `payments` using the supplied delivery, payment, and order-status enum values.
- Order history and email notification operations use the supplied `order_status_history` and `email_notifications` columns and enum values.

No change to the original 11-table schema is required for the reviewed features.

### Additional Store Settings table

The Store Settings page stores the store name, contact email, contact number, store address, and logo path. Those columns are not in the supplied 11 tables, so the project includes `backend/migrations/001_store_settings.sql` to create a separate `store_settings` table.

- Before running the migration: 11 tables.
- After running the migration: 12 tables.
- The migration does not alter or delete data from the original 11 tables.
- The migration must be run before opening the application because the public header and admin settings endpoints read from `store_settings`.

The exact supplied schema is included in `database/bapsshop_schema.sql`.

## 2. Instructor rubric review

| Instructor requirement | Result | Evidence / remaining work |
|---|---|---|
| React Hooks | PASS – code review | Pages and components use React Hooks such as `useState` and `useEffect` for state and data loading. |
| React Router DOM | PASS – code review | `App.jsx` defines the customer and admin routes; protected routes are used. |
| Zustand | PASS – code review | Auth and cart stores use Zustand; guest cart state is persisted in local storage. |
| Axios | PASS – code review | `api.js` configures Axios and frontend pages call the Express API. |
| Tailwind CSS | NEEDS IMPROVEMENT | Tailwind is configured and utility classes are used in shared components, but most page styling still uses custom CSS. |
| At least two user types | PASS – code review | Customer and administrator roles exist; `super_admin` is also supported. |
| Authentication and permissions | PASS – code review | Protected frontend routes and backend role middleware are present. The backend rechecks user status/role from MySQL. |
| Submit, retrieve, update, and delete/manage records | PASS – code review | Product, category, inventory, customer, order, and account operations exist. Category/product removal is implemented as archive/deactivation to preserve foreign-key-linked records. |
| Validation and error handling | NEEDS IMPROVEMENT | Required inputs and common database errors have readable handling. Browser and end-to-end testing is still needed. |
| React/API/database communication | PASS – code review | Axios calls Express routes; backend uses `mysql2/promise`. Live database behavior remains untested here. |
| Navigation and page connections | NEEDS IMPROVEMENT | Routes are present, but all navigation, redirects, and mobile interactions must still be tested in a browser. |
| Vercel deployment | NEEDS IMPROVEMENT | Frontend Vercel configuration exists. No deployed URL or deployed backend/database configuration was supplied, so deployment cannot be confirmed. |
| Approved flowchart / blueprint | MISSING FROM PROJECT ZIP | The approved diagram was not included. Compare the diagram against the running customer and admin workflows before submission. |
| Runtime / MySQL integration | NOT YET VERIFIED | The schema has been reviewed against backend queries, but no live database credentials or MySQL server were available for an integration test. |

## 3. Database-related implementation notes

- `categories.is_active` is used to hide archived categories from the customer catalog while keeping product foreign keys valid.
- `products.product_status` is used to hide archived/inactive products from the customer catalog.
- `product_variants` has a unique `(product_id, size, color)` key; selected sizes and colors create one inventory variant for each selected size/color combination.
- New product creation now inserts the product and all selected variants in one database transaction. If variant creation fails, the product insert is rolled back as well.
- Product/category removal is a soft delete (archive), not a physical DELETE, because the supplied foreign keys do not cascade from products/categories. This keeps order history and existing references safe.
- Store pickup uses `ready_for_pickup` and then `delivered` in the database. The customer timeline labels the final `delivered` state as “Picked up” for pickup orders.

## 4. Tests still required on the target laptop

- Install dependencies and run the frontend production build.
- Run the 11-table schema for a new database, then run the Store Settings migration.
- Confirm `/api/health` returns `success: true` and `database: bapsshop`.
- Test registration, login, guest cart, cart merge, checkout, COD, online-payment reference handling, and order cancellation.
- Test category archiving, product creation with multiple sizes/colors, generated SKUs, inventory updates, customer variant selection, and order-item snapshots.
- Test both delivery and store-pickup status progress, including administrator confirmation and correction.
- Test logo upload and saved Store Settings.
- Test responsive layouts on mobile and desktop.
- Deploy both the frontend and API/database configuration, then test the actual Vercel URL.
- Compare the completed website to the approved flowchart.

Do not mark these tests as passed until they have actually been run. The project ZIP does not include `.env` credentials and must not contain them.
