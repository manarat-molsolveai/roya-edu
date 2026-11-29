# ROYA EDU | رؤى التعليمية

Dynamic digital-products store for teachers. Static frontend (GitHub Pages) + Supabase (Postgres, Auth, Storage, RLS).

Live: https://manarat-molsolveai.github.io/roya-edu/

## Architecture
- Frontend: vanilla JS single-page app (hash routes), supabase-js from jsDelivr. Files: index.html, app.js, style.css, config.js.
- Backend: Supabase project `rfoqeljcsrknbmgntcbx` (Ireland). 27 tables, RLS on all, 21 SQL functions, 2 storage buckets.
- Only the publishable (public) key is in the frontend. No secret or service key is in this repo.

## Environment
`config.js` holds the project URL and the publishable key. Nothing else is needed to run the frontend.

## Database (db/ folder, run in order)
01_schema.sql, 02_security.sql (RLS, grants, storage policies, triggers), 03_functions.sql, 04_seed.sql.

## Security model
- Prices are computed on the server (`create_order`). The browser cannot set a price, status or role.
- Orders can be created only through the RPC. Customers cannot insert orders, payments or entitlements.
- Originals live in the private bucket `product-files`. A customer can sign a URL only after `request_download` finds a valid entitlement; the grant lasts 2 minutes, is logged and rate limited.
- Roles live in `profiles.role`. A trigger blocks any non-admin role/status/email change.
- Payment confirmation is an admin RPC that checks amount and currency, requires a unique provider reference and is idempotent.

## Payments: NOT enabled
No payment gateway is connected. Checkout records an order as "pending". An admin confirms payment manually after a bank transfer. This is intentional: no legal payment route exists yet. To add a gateway later, a verified webhook must call the same checks as `admin_confirm_payment`. Never trust a browser redirect.

## Known limitations
- Password-reset and confirmation emails need a custom SMTP provider (Supabase's built-in email only reaches team members).
- No product has a price or file yet. Pricing and files must come from the owner.
- Admin UI: products (incl. cover and original upload), orders (manual confirm / cancel / refund), customers, categories (add). Not built yet: bundles UI, coupon creation UI, grades/subjects/units/lessons editors, reviews, settings editor, order emails.
- Hash routes mean per-product SEO is limited (no server rendering, no sitemap per product).
- GitHub Pages cannot set HTTP security headers (CSP etc.).

## Launch checklist
1. Register the owner account on the site, then promote it to admin by SQL.
2. Configure custom SMTP, then enable "Confirm email" in Supabase Auth.
3. Add real products with real prices and files through the admin.
4. Decide the manual payment instructions (bank details) and publish them on the checkout page.
5. Revoke the setup access token in the Supabase dashboard.
6. Add a custom domain (optional) and review Terms/Privacy text.

## Tests
`tests/security_test.py` runs RLS, download protection and purchase-flow checks against the live project with throwaway users and removes them afterwards.
