# B.A.P.S. Shoe Shop — Manual Test Checklist

Run these tests after the local servers start and the API health endpoint reports `success: true` with database `bapsshop`.

## Database and API

- [ ] `GET http://localhost:5000/api/health` returns success and the expected database name.
- [ ] The database contains the 11 original tables from `database/bapsshop_schema.sql`.
- [ ] After running the Store Settings migration, the database contains 12 tables, including `store_settings`.
- [ ] `GET /api/products` returns products without exposing password hashes or other user data.
- [ ] Invalid API routes return a readable 404 response.

## Customer flow

- [ ] A customer can register with a valid name, email, and password.
- [ ] Duplicate email registration is rejected.
- [ ] A customer can sign in and sign out.
- [ ] A guest can browse the catalog and open product details.
- [ ] A guest can select a size and color and add an item to the browser cart.
- [ ] Cart contents remain after navigating between pages and opening the login page.
- [ ] Checkout redirects a guest to login.
- [ ] After login, the guest cart is synchronized with the user's cart in MySQL.
- [ ] Checkout refuses an order quantity greater than available stock.
- [ ] COD order placement creates an order, order items, payment, history row, and order notification queue row.
- [ ] Online demo payment requires a payment type and reference number.
- [ ] Delivery does not add a delivery fee; store pickup can be selected.
- [ ] A placed order reduces stock once.
- [ ] A customer can see their order history and cancel a pending order.
- [ ] Cancelling a pending order returns the reserved stock.
- [ ] Customer password can be changed while signed in.

## Admin flow

- [ ] A customer cannot open `/admin` or call `/api/admin` endpoints.
- [ ] An admin can create, edit, and archive products.
- [ ] An admin can upload a product image and see it in the storefront.
- [ ] In Products > Add product, choose "+ Add new category…", pick gender and shoe type, save: the product is created under the new category. Adding an existing gender + shoe type reuses it (no duplicate error).
- [ ] If adding the product or any selected size/color combination fails, no incomplete product record is left behind.
- [ ] An admin can add size/color variants and update stock quantities.
- [ ] An admin can view orders and update order status.
- [ ] An admin can review payment method/reference and update payment status.
- [ ] An admin can view customers and activate/deactivate customer accounts.
- [ ] An admin can create another admin account.
- [ ] An admin can change their password.
- [ ] An admin can update store name, contact details, address, and logo in Store Settings.
- [ ] An admin can archive a category; products already assigned to it remain in the database.
- [ ] New products can be created with multiple sizes and colors; every selected size/color combination appears in Inventory.
- [ ] Customers can select a size and a color separately, and the chosen combination is added to the cart.
- [ ] Admin order status changes require confirmation and appear in the customer's order timeline.
- [ ] An out-of-sequence status change is identified as a correction and confirmed separately before saving.
- [ ] Delivery orders show the shipped timeline; pickup orders show the ready-for-pickup timeline.

## Presentation / rubric evidence

- [ ] Show the React Router pages for customer and admin.
- [ ] Run `backend/migrations/001_store_settings.sql` once before testing Store Settings.
- [ ] Run `backend/migrations/002_admin_recycle_bin.sql` once before testing category cleanup and the admin recycle bin.
- [ ] Show Zustand stores for authentication and cart state.
- [ ] Show Axios requests to the Express API.
- [ ] Show React Hooks used for page state and API loading.
- [ ] Show Tailwind configuration and the app's responsive layouts.
- [ ] Show the Express-to-MySQL connection and the `bapsshop` health check.
- [ ] Show validation, error responses, and role middleware.
- [ ] Update the actual capstone flowchart if implementation changes; the diagram should match the running app.

Record the date, tester, test input, actual result, and pass/fail status for your capstone testing chapter. Do not mark a test as passed until you personally run it.


## Gmail email tests
- Configure `GMAIL_USER` and `GMAIL_APP_PASSWORD` in `backend/.env` using a Google App Password.
- Register a test customer and confirm a welcome email arrives.
- Place a test order and confirm the order-placed email arrives.
- Change order status in Admin and confirm the matching status email arrives.
- Mark an online payment as paid and confirm the payment-successful email arrives.
- Use Forgot password, open the emailed link within 30 minutes, and set a new password.
- Check `email_notifications.send_status` for order-related messages. Registration and password-reset emails are sent directly because those event types are not part of the supplied SQL enum.


## Admin record management
- [ ] Delete a category with no products; it should disappear from the category list.
- [ ] Try deleting a category that has products; it should be blocked with a clear message.
- [ ] Confirm legacy inactive categories with no products are removed by migration 002.
- [ ] Search orders by order number, customer, phone, address, or item name.
- [ ] Filter orders by date and move between list pages.
- [ ] Open an order and verify recipient, phone, full delivery address, items, payment, and order status history.
- [ ] Update an order status and verify the admin and customer timelines show the update.
- [ ] Move an order to the recycle bin and restore it.
- [ ] Search customers, open a customer profile, and review recent orders.
- [ ] Move a customer to the recycle bin and verify their account is deactivated.
- [ ] Restore a customer and verify the previous account status returns.
- [ ] Save store contact details and verify they appear in the customer website footer.
- [ ] Confirm inventory stock editing continues to work.
