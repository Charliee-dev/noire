# NOIRE

A considered menswear store, designed and built end to end: a Figma design system and prototype, a vanilla HTML/CSS/JS storefront, and a Node/Express API on MongoDB with Razorpay payments.

**Live:** [noire-beta.vercel.app](https://noire-beta.vercel.app) · Payments run in **Razorpay test mode**, so no real money is taken and nothing is shipped.

## What's inside

| Part | Stack | Notes |
|---|---|---|
| `frontend/` | HTML, CSS, JavaScript modules | No build step. Design tokens in `css/tokens.css` mirror the Figma variables. Deployed to Vercel and GitHub Pages. |
| `frontend/admin/` | Same modules | Fulfilment, catalogue and stock editing, contact inbox. Admin role checked by the API. |
| `backend/` | Node 20+, Express 5, Mongoose 9, Razorpay | Deployed to Render. See [`backend/README.md`](backend/README.md) for the API. |

## Engineering decisions

- **Money is calculated only on the server.** The bag stores product, colour, size and quantity, and every total, including the Razorpay amount, comes from database prices.
- **Payments follow Razorpay's verified flow.**
  - The server creates the Razorpay order for an exact amount.
  - It checks the signature in constant time.
  - It marks the order paid once, so replays and double clicks are safe.
  - It decrements stock atomically per colour and size.
- **Rules live in one place.** Shipping (free from ₹5,000, otherwise ₹149) is set in `backend/config/commerce.js` and served at `/api/config`; the storefront never hard-codes it.
- **Guests can shop before signing up.** A signed-out bag lives on the device and merges into the account at sign-in.
- **Built for a cold start.** Render's free tier sleeps, so slow requests show a "waking the server" notice and the product grid shows skeletons.
- **Accessibility:**
  - native `<dialog>` for drawers and modals;
  - field-level error messages linked to their inputs;
  - visible focus, 44 px touch targets;
  - AA contrast, checked numerically;
  - `prefers-reduced-motion` respected.

## Run it locally

```bash
cd backend && npm install
npm run dev:memory          # API on :5001 with a throwaway in-memory database and sample data
# in another terminal, from the repo root:
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Open http://127.0.0.1:5500. The dev server prints two local-only accounts (a customer and an admin). To take a test payment locally, put your Razorpay **test** keys in `backend/.env`.

```bash
cd backend && npm test      # 43 API tests: pricing, checkout, payments, stock, auth, admin
```

## Credits

Design, front end and back end by Chiranjeev Deka. v3 product and editorial photography is from Pexels; see [`frontend/images/CREDITS.md`](frontend/images/CREDITS.md). No third-party brand imagery is used.
