# NOIRE API

Express 5 + MongoDB (Mongoose) + Razorpay. Deployed on Render.

```bash
npm install
cp .env.example .env   # fill in real values
npm run dev            # http://localhost:5001
npm test               # 43 tests against an in-memory MongoDB; Razorpay is stubbed
```

## Design rules

- **Money is only calculated on the server.** The cart stores product, colour, size and quantity, and `services/pricing.js` prices it from the database every time.
- **Shipping rules live in one place.** Free from ₹5,000, otherwise ₹149, both set in `config/commerce.js` and exposed at `GET /api/config`.
- **Payment follows Razorpay's standard flow.** `create-order` saves an unpaid order and creates a Razorpay order for exactly that amount. `verify` checks the HMAC signature in constant time, marks the order paid exactly once (replays and double submits are safe) and decrements stock atomically per colour and size.
- **Errors use one shape:** `{ success: false, message, errors? }`, where `errors` maps field names to messages.

## Endpoints

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | – | Liveness and database status |
| `GET /api/config` | – | Currency, shipping rule and Razorpay key ID |
| `POST /api/auth/signup` | – | `{ name, email, password }` creates an account and returns `{ token, user }` |
| `POST /api/auth/login` | – | `{ email, password }` returns `{ token, user }` |
| `GET/PUT /api/auth/me` | user | Reads the profile or updates the name |
| `PUT /api/auth/me/address` | user | Saves the default delivery address |
| `PUT /api/auth/me/password` | user | `{ currentPassword, newPassword }` |
| `GET /api/products?category=&q=` | – | Active catalogue |
| `GET /api/products/:idOrSlug` | – | One product |
| `GET /api/cart` | user | Priced bag: lines, subtotal, shipping, total |
| `POST /api/cart/items` | user | `{ productId, colour, size, qty }` |
| `PATCH /api/cart/items/:id` | user | `{ qty }` |
| `DELETE /api/cart/items/:id` | user | Removes a line |
| `POST /api/cart/merge` | user | Merges a signed-out bag after sign-in |
| `GET /api/wishlist` | user | Saved products |
| `PUT/DELETE /api/wishlist/:productId` | user | Saves or removes a product |
| `POST /api/payment/create-order` | user | `{ address, saveAddress? }` returns Razorpay Checkout options |
| `POST /api/payment/verify` | user | Razorpay success payload; returns the paid order |
| `GET /api/orders`, `GET /api/orders/:id` | user | The user's paid orders |
| `POST /api/contact` | – | `{ name, email, orderNumber?, message }` |
| `/api/admin/products` (`GET`, `POST`, `PATCH /:id`, `DELETE /:id`) | admin | Catalogue management (deleting archives the product) |
| `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status` | admin | Fulfilment (Paid → Shipped → Delivered) |
| `GET /api/admin/messages` | admin | Contact messages |

## Catalogue

`npm run seed:catalogue -- --dry-run` previews the change; `-- --confirm` applies `data/catalogue.js`. Products that are no longer listed are archived rather than deleted, and users and orders are never modified.
