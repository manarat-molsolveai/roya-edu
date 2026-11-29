# Security report (ROYA EDU)

## Controls in place
- Row Level Security on all 27 tables plus storage policies. Only the publishable key is in the frontend. No secret or service key is stored in the repo.
- Roles: `profiles.role`; a trigger blocks role/status/email changes by anyone who is not an admin. Tested.
- Prices, totals, discounts and ownership are computed in SQL functions, never in the browser.
- Orders, payments, entitlements and download grants cannot be written by customers directly.
- Originals are in a private bucket. Access needs an active entitlement, a 2-minute grant, a log row and a rate limit (30 per hour).
- Payment confirmation: admin only, checks amount and currency, unique provider reference, idempotent. Audit triggers log admin changes.
- Receipts: private bucket, owner-folder write, image/PDF only, 5 MB.
- Text is HTML-escaped before rendering; product JSON-LD escapes "<".

## Known gaps (honest)
- No HTTP security headers (GitHub Pages cannot set CSP, HSTS control or frame options). Moving to a host that allows headers would fix this.
- supabase-js loads from a CDN (jsDelivr) without a hash pin.
- No CAPTCHA or email verification until custom SMTP is configured; account sign-up can be abused (Supabase rate limits apply).
- Downloads are not watermarked; a buyer can share a file once downloaded.
- Real payment is not connected. Orders are paid by manual transfer and confirmed by an admin.
- Free-tier project: no scheduled backups and it can pause after inactivity.
- A temporary Supabase personal access token was used for setup and tests. Revoke it after use.
