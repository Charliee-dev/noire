# NOIRE production-readiness review

Date: 21 Dec 2026 · Scope: `backend/` (Express + MongoDB on Render), `frontend/` (static site on Vercel and GitHub Pages) · Payments: Razorpay **test mode**.

## Summary

The store is in good shape for a public demo. Pricing, payment verification, access control, validation and output escaping are done properly and covered by tests. This review fixed three issues and lists the rest by severity, with the ones that need an owner decision marked.

## Fixed in this change

| Severity | Issue | Fix |
|---|---|---|
| Medium | The storefront sent no security headers, so sign-in and checkout pages could be framed by another site (clickjacking). | `frontend/vercel.json` adds `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, a referrer policy and a permissions policy. A full script CSP was left out on purpose, see below. |
| Medium | Changing the password did not sign out other devices: tokens stayed valid for 7 days. | `passwordChangedAt` on the user; `requireAuth` refuses tokens issued before it. The change-password response returns a fresh session. Test added. |
| Low | Sign-in timing showed which emails have accounts (an unknown email skipped the bcrypt check). | Unknown emails are checked against a dummy hash. Test added. |
| Low | Unpaid checkout attempts were never cleaned up. | A TTL index (`unpaid_order_ttl`) deletes orders with `paid: false` 7 days after creation; paid orders are never touched. Added 22 Dec 2026. Test added. |
| Low | Checkout said an order confirmation would be emailed, but the store sends no email. | The message now says where to find the order. Fixed 24 Dec 2026. |
| Low | Moderate advisory in `axios` (used by the Razorpay SDK). | Updated in the lockfile. Fixed 24 Dec 2026. |
| Low | Footer grey was 4.05:1 on the light footer; checkout and admin had no `h1`. | New `--iron-gray` token (5.7:1); headings added for screen readers. Fixed 24 Dec 2026. |
| Low | Adding to the bag from two tabs or devices at the same moment could return a 500 or lose one of the adds. | Bag saves are version-checked and retried. Fixed 24 Dec 2026. Tests added. |

Tests: `npm test` in `backend/`, 48/48 pass.

## Checked and fine

- **Payments:** totals are priced on the server; the Razorpay order amount is checked; the signature is verified with a constant-time comparison; an order is claimed atomically, so a retry or double submit can't pay twice; a user can only confirm their own order.
- **Access control:** roles are read from the database on every request; admin routes need `requireAdmin`; order and account routes are scoped to the signed-in user; admin product writes accept only listed fields.
- **Input:** every write is validated with length limits; search input is regex-escaped; JSON bodies are capped at 100 KB.
- **Abuse:** rate limits on sign-in, sign-up, password change and the contact form.
- **API headers:** Helmet (CSP, HSTS, nosniff, frame protection) and a CORS allowlist.
- **Secrets:** read from the environment and checked at start-up; `JWT_SECRET` must be at least 32 characters; none are committed.
- **Dependencies:** `npm audit --omit=dev` reports 0 vulnerabilities.
- **Logging:** unexpected errors are logged without request bodies (no passwords in logs).
- **Frontend:** server data is inserted through `esc()`; no XSS found. Public pages: one `h1`, descriptions, alt text, labelled fields, no console errors, no horizontal overflow at 390 px. Private pages are `noindex`.

## Open items

| Severity | Item | Recommendation | Owner decision? |
|---|---|---|---|
| Medium | **No Razorpay webhook.** If a shopper pays and closes the tab before the browser calls `/api/payment/verify`, the order stays unpaid. | Add a `payment.captured` webhook endpoint verified with a webhook secret, and register it in the Razorpay dashboard. Matters before taking real payments. | Yes (Razorpay dashboard + new Render env var) |
| Medium | **Free Render plan sleeps.** The first request after idle takes 30–50 s. The store shows a "waking the server" state, but shoppers still wait. | Paid instance, or an uptime pinger (against Render's spirit on the free plan). | Yes (cost) |
| Low | **No script Content-Security-Policy on the storefront.** | Add `script-src 'self' https://checkout.razorpay.com` and matching `connect-src`/`frame-src` after testing a full test-mode checkout locally, so payments aren't blocked. | No, but needs a checkout test |
| Low | **Tokens live in `localStorage`.** Normal for this design; XSS would expose them, which the escaping above guards against. | Keep as is, or move to httpOnly cookies with CSRF protection in a larger refactor. | Yes (refactor) |
| Low | **No error monitoring.** Errors go to Render logs only. | Add an error tracker (for example Sentry) if the store takes real orders. | Yes (new service) |
| Info | Sign-up says when an email already has an account. | Usual trade-off for clear UX; rate-limited. Keep. | No |
| Info | No change-password screen in the storefront (API only). | Add one to the account page if wanted. | Yes (feature) |

## Not covered

A full test-mode checkout, the account and admin screens while signed in, and screen-reader testing were not run in this review.
