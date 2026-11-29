# Testing report (ROYA EDU)

Run against the live project on 2026-11-29 with throwaway users (all deleted afterwards).
Run again: `SUPABASE_ACCESS_TOKEN=... sh tests/run_tests.sh`

## Result: 55/55 security tests + 28/28 end-to-end tests passed

### Security / access control (security_test.py, 55)
Anonymous: cannot read orders, order_items, payments, entitlements, download grants/logs, carts, audit logs, product files, coupons or profiles; cannot insert products; cannot call request_download or admin_stats; can list only published or coming-soon products; catalog search works for all sort modes.
Customer: sees only own profile; cannot promote self to admin; cannot insert products, orders or entitlements; cannot confirm payments or call admin functions; cannot write into another user's cart; cannot read another user's order; cannot mark own order paid.
Downloads: originals not reachable by public URL, by anonymous users, or by a customer before payment; request_download refused when unpaid, for non-owners and after refund; a paid owner gets a 2-minute signed URL that returns the real file.
Payment: wrong amount rejected; right amount accepted; repeat confirmation creates only one entitlement.
Input: slug constraint blocks bad slugs; customers cannot upload to the private or public buckets.

### Bundles, coupons, receipts (e2e_bundle_coupon_receipt.py, 28)
Bundle price comes from the server; 20% coupon gives 19.20; expired, inactive and unknown coupons rejected; per-user coupon limit enforced; order total and discount stored correctly; bundle purchase grants both products; refund revokes both; owned products cannot be re-bought; coupons are invisible to customers; receipt upload only into own folder, only image/PDF up to 5 MB, readable only by owner and admin, attachable only while the order is pending.

### Manual browser checks (screenshots inspected)
Home, catalog, product, browse, login, admin guard, logged-in admin (dashboard tabs, lessons, coupon created in the UI, settings), phone width 390px (one real overflow bug found and fixed).

### Not covered yet
Clicked UI upload of a product file and of a receipt (covered by API tests only); screen reader testing; load testing; automated tests on every deploy (the scripts run on demand).
