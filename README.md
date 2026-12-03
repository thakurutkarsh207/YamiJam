# Sakura Food

A premium Japanese food ordering platform built with React, Vite, Express, and MongoDB. The storefront includes 30 realistic dishes and works immediately in local demo mode. It now includes light/dark mode, English/Japanese localization, advanced menu filters, product customization, PWA/offline support, coupon flows, scheduled delivery, and API-backed role and payment foundations.

## Run the storefront

```powershell
npm install
npm run dev:client
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). In demo mode, the cart, favourites, account, checkout, and order history are stored in the browser. The demo admin page also lets you manage local dishes, categories, and order statuses. Use `SAKURA15` at checkout for 15% off the first demo order.

## Run the API

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and a private, long `JWT_SECRET`.
2. Install dependencies with `npm install`.
3. Start MongoDB, then seed the sample catalogue with `npm run seed -w server`.
4. Start the API with `npm run dev:server`.
5. Copy `client/.env.example` to `client/.env` to enable API-backed sign-in and checkout, then restart Vite.

The API listens on port 5000 by default. `GET /api/health` reports API and database status. If the API is enabled, orders require a signed-in user; `SAKURA15` is validated and limited to the first order on the server. Password reset is intentionally reported as unavailable until an email delivery provider is configured.

To grant administrator access, first register a user, then promote that account in MongoDB:

```javascript
db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
```

Admin-only endpoints are protected by both JWT authentication and the user role. Product images use Unsplash URLs; replace them with licensed production assets before launch.

## Included routes

- Storefront: `/`, `/menu`, `/menu/:id`
- Basket and checkout: `/cart`, `/checkout`, `/order-confirmed/:id`
- Customer area: `/account`
- Demo admin overview: `/admin`
- API: `/api/auth`, `/api/products`, `/api/categories`, `/api/cart`, `/api/orders`, `/api/users`, `/api/admin/stats`

The client uses INR pricing, responsive custom CSS, and local browser persistence for demo flows. The API data models cover users, products, categories, carts, orders, and reviews.

## Docker

```powershell
$env:JWT_SECRET="replace-with-a-long-random-production-secret"
docker compose up --build
```

This starts MongoDB on 27017, the API on 5000, and the PWA storefront on 5173. Seed demo data separately inside the API container or with `npm run seed -w server` while MongoDB is available.

Demo accounts seeded by `npm run seed -w server`:

- Admin: `admin@sakurafood.local` / `SakuraAdmin123`
- Customer: `customer@sakurafood.local` / `SakuraCustomer123`
- Delivery: `delivery@sakurafood.local` / `SakuraDelivery123`

Live admin, delivery, coupon, address, loyalty, notification, and payment endpoints are available under `/api/v1`. Interactive Swagger docs are served at `/api/docs`.
