# Glowora marketplace API integration

## Configuration

The Vite client reads `VITE_API_URL` from `.env`. The configured value is `https://glowerora-api.onrender.com`; the client appends `/api/v1`. `.env` is ignored by Git, and `.env.example` contains the same public API origin. No credentials are stored in the frontend. Bearer tokens are held in memory separately for `website`, `vendor` and `admin` panels.

## API-backed flows

| Area | Current integration |
|---|---|
| Public catalog | Products and categories load from API; product search, price, rating and sort parameters query the API; product detail and related products use slugs/endpoints from API |
| Customer auth | Register, login, logout, forgot-password, reset-password; API token is required for private screens |
| Cart and wishlist | Server cart add/update/remove, wishlist IDs and add/remove |
| Checkout | Address selection, server checkout preview, coupon validation by preview, COD order placement and server order result |
| Customer account | Profile, addresses, password, orders, cancellation, return requests and HTML invoices |
| Reviews and discovery | Review submission, related recommendations and signed-in recently-viewed writes |
| Vendor portal | API dashboard, product create/list, product image upload, stock edits, order status updates and review list |
| Admin portal | Dashboard, vendors and approvals, products and approvals, customers/status, orders, returns, reviews, categories, coupons and reports |

The pages use existing Glowora styles. Product, order, vendor, customer and dashboard fixtures are no longer used as API fallbacks; API failures render error states instead of demo records.

## API contract gaps

The supplied API docs do not define endpoints for online payment/webhooks, admin role and permission management, audit logs, shipping partner configuration, delivery zones/PIN serviceability, payout/settlement/bank accounts, vendor business document upload, vendor application status, CMS content, customer support tickets, exchanges, bulk import/export, or customer-facing coupon discovery. Those features are not represented as working production features in the API-backed panels. COD is the only documented payment method. Vendor product images are supported by the documented multipart endpoint.

## Reference comparison

Trendora was inaccessible during this session, so its public navigation and authenticated admin/vendor pages are **unverified**. No specific Trendora-only behavior is assumed. The detailed module comparison in the user's request has been mapped to the supplied API docs above.

## Verification and local start

```bash
npm install
npm run dev
```

The current configured origin `https://glowerora-api.onrender.com` returned HTTP 200 with the app healthy and database connected. Role logins returned HTTP 200 for super admin, vendor and customer using the credentials supplied in the conversation. Bearer tokens were not saved or printed.

The backend CORS response allows `https://prernaingale501-bit.github.io` but not the local Vite origin. `vite.config.js` proxies local `/api` requests to the configured backend. A local proxy request returned HTTP 200 from the new GLOWORA API. Production requests use the API origin directly.

`npm run build` passes with Vite's existing large-chunk warning. `package.json` has no lint, type-check or automated-test scripts. Auth credentials were checked, but no order, refund or other write transaction was submitted. Actual browser CORS on the deployed GitHub Pages site was not tested.
