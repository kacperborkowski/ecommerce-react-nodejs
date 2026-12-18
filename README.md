# E-commerce shop (Next.js + NestJS + PostgreSQL)

[![CI](https://github.com/kacperborkowski/ecommerce-react-nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/kacperborkowski/ecommerce-react-nodejs/actions/workflows/ci.yml)

A simple online shop built as a portfolio project. It covers the whole shopping path:

- home page with featured products,
- product search with filters (category, brand, price), facet counts and sorting,
- product page,
- cart for guests (kept in a cookie) and for signed-in users (kept in the account, the same on every device),
- user accounts: registration, sign-in and logout, order history,
- checkout with delivery and payment methods, and an order confirmation page,
- admin panel (a separate React app): all orders with status changes, product prices and stock.

The project runs locally only. Clone it, start the database in Docker and run the shop and the backend with a few commands.

## Tech stack

| Part | Technologies |
|---|---|
| Shop | Next.js 16 (App Router, Server Components), React 19, TypeScript, TanStack Query, React Hook Form, Zod, CSS Modules |
| Admin panel | React 19, TypeScript, Vite, React Router, TanStack Query, CSS Modules |
| Backend | Node.js 22, NestJS, class-validator |
| Database | PostgreSQL 18 in Docker, plain SQL with [`pg`](https://node-postgres.com), migrations with [dbmate](https://github.com/amacneil/dbmate) |
| Tests | Vitest, supertest (backend unit and API tests), Playwright (end-to-end tests in a browser) |

## Requirements

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for the database)
- Node.js 22. With [nvm](https://github.com/nvm-sh/nvm), run `nvm use` in the project folder; the version is set in `.nvmrc`.

## Getting started

### 1. Start the database

In the project root, create the `.env` file and set your own password in `POSTGRES_PASSWORD`:

```bash
cp -n .env.example .env
```

`-n` never overwrites an existing `.env`. This matters: PostgreSQL reads the password only when the database is created for the first time, so changing it later breaks the connection.

Start PostgreSQL in the background:

```bash
docker compose up -d
```

### 2. Run the backend

In the `backend` folder, create the `.env` file. In `DATABASE_URL`, use the same password as in the root `.env`:

```bash
cd backend
cp -n .env.example .env
```

If the backend fails with `password authentication failed for user "shop"`, the passwords in the two `.env` files do not match.

Install dependencies, create the tables and load the demo products:

```bash
npm install
npm run db:migrate
npm run db:seed
```

Start the API on http://localhost:3000:

```bash
npm run start:dev
```

### 3. Run the shop

In a second terminal, in the `shop` folder:

```bash
cd shop
npm install
npm run dev
```

Open http://localhost:5173. Next.js forwards `/api` and `/images` requests to the backend (`rewrites` in `next.config.ts`). The backend must be running: pages with products are rendered on the server, which asks it for the data.

### 4. Run the admin panel (optional)

The admin panel is a separate app. First make an admin: sign up in the shop, then in the `backend` folder give that account the admin role:

```bash
npm run admin:grant -- your@email.com
```

In a third terminal, in the `admin` folder:

```bash
cd admin
npm install
npm run dev
```

Open http://localhost:5180 and sign in with that account. The session cookie belongs to `localhost`, so if you're already signed in to the shop, you're signed in here too. Customers see an "Admins only" page.

## End-to-end tests (Playwright)

The tests in `e2e/` click through the shop in a real browser: search with filters and sorting, the whole purchase from the search bar to the order confirmation, registration with signing in and out, and the order history of a signed-in user.

The database must be running with migrations and seed applied. Playwright starts the backend, the shop and the admin panel by itself, or uses them if they're already running. Orders and accounts created by the tests are removed at the end (stock is given back).

First time only, in the `e2e` folder:

```bash
npm install
npx playwright install chromium
```

Run the tests:

```bash
npm test
```

`npm run test:ui` opens Playwright's interactive mode, where you can watch each step. After a failure, `npm run report` shows what happened.

## Data persistence

The database files are kept in the Docker volume `db-data`, so your data survives restarts of the app, `docker compose down` and computer restarts.

To start over with an empty database (this deletes all data):

```bash
docker compose down -v
```

Then run `npm run db:migrate` and `npm run db:seed` in `backend` again.

## Useful commands

Backend (`backend` folder):

| Command | What it does |
|---|---|
| `npm run start:dev` | starts the API and restarts it on file changes |
| `npm test` | unit tests |
| `npm run test:e2e` | end-to-end tests of the API (the database must be running) |
| `npm run lint` | linter |
| `npm run db:new -- name` | creates a new migration file |
| `npm run db:migrate` | runs pending migrations (run it after every `git pull` that adds a migration) |
| `npm run db:rollback` | rolls back the last migration |
| `npm run db:status` | shows applied and pending migrations |
| `npm run db:seed` | loads the demo products (safe to run again) |
| `npm run admin:grant -- email` | gives an existing account the admin role (`--revoke` takes it away) |
| `npm run openapi` | writes `openapi.json`, the description of the API (run it after changing an endpoint or a response; CI checks it) |

Shop (`shop` folder) and admin panel (`admin` folder):

| Command | What it does |
|---|---|
| `npm run dev` | starts the dev server (shop on port 5173, admin panel on 5180) |
| `npm run build` | type-checks and builds the production bundle |
| `npm run lint` | linter |
| `npm run typecheck` | type check without a build (shop only; `npm run build` does it in the admin panel) |
| `npm run api:types` | makes `src/shared/api/schema.d.ts`, the API types, from `backend/openapi.json` (run it after `npm run openapi` in the backend) |

Database console (project root):

```bash
docker compose exec db psql -U shop -d shop
```

Use the user and database names from your root `.env` if you changed them.

## API

With the backend running, http://localhost:3000/api/docs shows every endpoint with its parameters and responses (Swagger UI), and you can try them there. The same description is saved in [`backend/openapi.json`](backend/openapi.json) (the OpenAPI format), made from the code by `npm run openapi`.

| Endpoint | Description |
|---|---|
| `GET /api/products` | the first page of products (12 per page) |
| `GET /api/products?q=nova pro` | products whose name contains every word of the query (case-insensitive) |
| `GET /api/products?category=laptops` | filter by category: `smartphones`, `laptops`, `headphones`, `smartwatches` |
| `GET /api/products?brand=Voltix&brand=Aurel` | filter by one or more brands |
| `GET /api/products?minPrice=100000&maxPrice=200000` | filter by price range in grosze (limits included) |
| `GET /api/products?sort=price_asc` | sort by `price_asc`, `price_desc` or `name_asc` |
| `GET /api/products?page=2&pageSize=24` | another page; `pageSize` from 1 to 48, default 12 |

All parameters can be combined, e.g. `?q=watch&brand=Aurel&sort=price_desc&page=2`. Invalid values return `400`.

The response is one page of products with the numbers needed for page links:

```json
{ "items": [ ... ], "total": 20, "page": 2, "pageSize": 12, "totalPages": 2 }
```

`total` counts every product that matches the filters, not only the ones on this page.

| Endpoint | Description |
|---|---|
| `GET /api/products/facets` | options for the filters panel: categories and brands with product counts, and the price range. Accepts the same filters as `/api/products`; each facet ignores its own filter, so selecting one brand still shows counts for the others |
| `GET /api/products/:slug` | a single product, e.g. `/api/products/voltix-nova-12`; `404` if it does not exist |

### Cart

A guest's cart is identified by an `httpOnly` cookie `cartId` (a random UUID), set on the first `POST /api/cart/items`. A signed-in user's cart belongs to the account instead, so it's the same on every device. Every cart endpoint returns the whole cart with totals calculated on the server.

After signing in, the guest cart moves into the account's cart and the `cartId` cookie is removed. A product that is in both carts gets the quantities added up, as far as the stock allows. After logging out, the browser is a guest with an empty cart; the account's cart waits for the next sign-in.

| Endpoint | Description |
|---|---|
| `GET /api/cart` | the current cart; an empty cart if there is no cookie yet |
| `POST /api/cart/items` | add a product: `{ "productId": 3, "quantity": 1 }` (quantity is optional); adding the same product again increases its quantity |
| `PATCH /api/cart/items/:productId` | set the quantity: `{ "quantity": 2 }` |
| `DELETE /api/cart/items/:productId` | remove a product from the cart |

Quantities are limited to the product stock (and 99); going over returns `409`. A product that is not in the cart returns `404`.

### Checkout and orders

| Endpoint | Description |
|---|---|
| `GET /api/checkout/options` | delivery methods with prices and payment methods |
| `POST /api/orders` | turns the cart into an order (see below); when you're signed in, the order is linked to your account |
| `GET /api/orders` | your orders, newest first, with the products in each; `401` when not signed in |
| `GET /api/orders/:id` | an order, for the confirmation page; the id is a random UUID |

`POST /api/orders` body:

```json
{
  "idempotencyKey": "7f0c2c1e-3b9a-4d55-9c8e-2f1a6b0d4e11",
  "customer": { "email": "jan@example.com", "firstName": "Jan", "lastName": "Kowalski", "phone": "+48 600 100 200" },
  "address": { "street": "Prosta 1", "postalCode": "00-950", "city": "Warszawa" },
  "deliveryMethod": "courier",
  "paymentMethod": "blik"
}
```

Placing an order runs in one database transaction: it locks the products, checks the stock, saves the order with the current prices, takes the pieces out of stock and deletes the cart. If anything fails, nothing is saved. Sending the same `idempotencyKey` again returns the existing order (`200`) instead of creating a second one. Payment is not processed: the order is saved with the chosen method and status `placed`.

### Accounts

A logged-in browser is identified by an `httpOnly` cookie `sessionId` (a random token, valid for 30 days).

| Endpoint | Description |
|---|---|
| `POST /api/auth/register` | create an account and log in: `{ "email": "jan@example.com", "password": "at least 8 characters", "firstName": "Jan", "lastName": "Kowalski" }`; `409` if the email is taken |
| `POST /api/auth/login` | log in: `{ "email": "...", "password": "..." }`; `401` with the same message for an unknown email and a wrong password |
| `POST /api/auth/logout` | log out (`204`); the session is deleted on the server, so the old cookie stops working |
| `GET /api/auth/me` | the logged-in user, or `{ "user": null }` for a guest |

Emails are saved in lower case, so `Jan@Example.com` and `jan@example.com` are one account.

**Limit on sign-in attempts.** After 5 attempts within 15 minutes, `POST /api/auth/login` answers `429` with a `Retry-After` header (seconds to wait) and the message "Too many sign-in attempts. Try again in N minutes.", even if the password is right. A successful sign-in resets the count, and the block lifts 15 minutes after the first attempt. The limit is per email (attempts are kept in the `login_attempts` table), and emails without an account are limited the same way, so the answer doesn't reveal which emails exist. It isn't per IP address: in this project the shop's requests reach the backend through Next.js, so every visitor has the same address, and the `X-Forwarded-For` header is passed on unchecked from the browser. Behind a reverse proxy that sets the real client address, a per-IP limit would be added too.

### Wishlist

For signed-in users only (`401` for guests). Every endpoint returns the whole wishlist, newest first: `[{ "product": { ... }, "addedAt": "..." }]`.

| Endpoint | Description |
|---|---|
| `GET /api/wishlist` | the wishlist |
| `PUT /api/wishlist/:productId` | add a product; adding it again changes nothing. `404` for unknown or hidden products, `409` when the list already has 100 products |
| `DELETE /api/wishlist/:productId` | remove a product; removing one that isn't there changes nothing |

A product hidden after it was added stays on the list with `isActive: false`.

### Admin

Every account has a role: `customer` (everyone who signs up) or `admin`. There is no endpoint that makes admins; give an existing account the role from the `backend` folder:

```bash
npm run admin:grant -- jan@example.com
```

`--revoke` at the end takes the role away. The endpoints below answer `401` without signing in and `403` for customers.

| Endpoint | Description |
|---|---|
| `GET /api/admin/orders` | all orders, newest first: `?status=placed`, `?page=2`, `?pageSize=50` (up to 100, default 20) |
| `GET /api/admin/orders/:id` | the whole order, with items and address |
| `PATCH /api/admin/orders/:id` | change the status: `{ "status": "paid" }` |
| `POST /api/admin/products` | add a product: `{ "name": "Voltix Nova 13", "brand": "Voltix", "category": "smartphones", "description": "...", "price": 279900, "stock": 10 }`; the page address (`voltix-nova-13`) is made from the name and never changes; `409` if it's taken |
| `GET /api/admin/products` | the same search as `GET /api/products`, with hidden products too (`isActive: false`) |
| `GET /api/admin/products/:id` | one product, for editing |
| `PATCH /api/admin/products/:id` | change any of `name`, `description`, `price` (grosze), `stock` and `isActive`: `{ "price": 179900, "stock": 10 }` |
| `POST /api/admin/products/:id/image` | upload the product image: a form (`multipart/form-data`) with the file in the `image` field. PNG, JPEG or WebP up to 2 MB, recognised by the file's content; anything else returns `400`, a bigger file `413`. The previous uploaded image is deleted |

An order goes `placed` → `paid` → `shipped`, and can be `cancelled` until it's shipped. Other changes return `409`. Cancelling puts the ordered pieces back in stock. Products are listed with the shop's `GET /api/products`.

**Hiding products.** Products are hidden (`isActive: false`) instead of deleted, because orders point to the products that were bought. A hidden product disappears from the shop: lists, filter counts and its page (`404`), and it can't be added to a cart. In a cart it was already in, it stays with `available: false`, isn't counted in the totals, and placing the order returns `409` until it's removed.

Uploaded images are saved in `backend/public/images/uploads/` and served at `/images/uploads/...`. Like the database, they're data, not code, so git ignores them. SVG can't be uploaded: it can contain scripts, which would run on the shop's own address.

## Project structure

```
├── docker-compose.yml        # PostgreSQL for local development
├── backend/                  # NestJS API
│   ├── db/migrations/        # SQL migrations (dbmate)
│   ├── db/seeds/             # demo data
│   ├── public/images/        # product illustrations (SVG), served at /images
│   ├── src/database/         # connection pool and transactions
│   ├── src/products/         # products: list, search, filters, facets
│   ├── src/cart/             # cart of a guest or an account
│   ├── src/orders/           # checkout options and orders
│   ├── src/auth/             # registration, login, sessions, roles
│   ├── src/admin/            # admin API: all orders, editing products
│   ├── src/wishlist/         # wishlist of a signed-in user
│   └── test/                 # API tests against the database
├── e2e/                      # Playwright tests of the shop and the admin panel
├── admin/                    # admin panel (separate React app, port 5180)
│   └── src/
│       ├── app/              # router, admin-only layout
│       ├── pages/            # sign in, orders, order, products
│       ├── modules/          # auth, orders, products (API calls and hooks)
│       └── shared/           # API client, price formatting (copied from the shop)
└── shop/                     # the shop (Next.js, port 5173)
    └── src/
        ├── app/              # routes: one folder per address, page.tsx in each
        ├── modules/          # business areas: catalog, cart, checkout, auth...
        └── shared/           # API clients (browser and server) and UI helpers
```

Route files in `shop/src/app` stay thin: they set the page title, load public data on the server and render components from `modules`. Modules never import from `app`.

## Design decisions

- **Next.js with server rendering for the shop.** Pages with products (home, search, product) are rendered on the server, so their content, titles and descriptions are in the HTML for search engines; product pages also include structured data (JSON-LD) with price and availability. What depends on the visitor (cart, checkout, account) is loaded in the browser. The shop started as a Vite app and was rewritten page by page; the old version is in the git history.
- **The admin panel is a separate app.** Customers never download its code, it can have its own look and release cycle, and its access is checked on the server (`AdminGuard`), not only in the browser.
- **The API describes itself, and the frontends' types come from that description.** The Swagger plugin for NestJS reads the TypeScript types and validation rules of the controllers and writes `openapi.json`; `openapi-typescript` turns it into the types the shop and the admin panel use (`schema.d.ts`), so no type is written by hand twice. If an endpoint changes, regenerating makes TypeScript point at every place in the frontends to fix, and CI fails if either file is out of date. Response types are classes, not interfaces, because interfaces disappear when TypeScript is compiled.

  After changing the API: `npm run openapi` in `backend/`, then `npm run api:types` in `shop/` and `admin/`.
- **Plain SQL instead of an ORM.** Queries are written by hand with parameters (`$1`), which protects against SQL injection. Migrations are plain SQL files.
- **Images stored as files, the database keeps only their address** (`image_url`). The backend serves them from `backend/public/images`; in a bigger shop the same column would point to a CDN or object storage. The product illustrations are simple SVGs made for this project (the brands are fictional).
- **Sessions in the database instead of JWT.** The cookie holds a random token and the database keeps its SHA-256 hash, so logging out really ends the session on the server. Passwords are hashed with scrypt (built into Node.js) with a random salt per password.
- **Prices in the smallest currency unit** (grosze, integers), so there are no floating-point rounding errors.
- **Search state lives in the URL** (`/search?q=...&page=2`). Links can be shared, and the back button and page refresh work.
- **Built-in `fetch` instead of axios**, wrapped in small typed clients: one for the browser and one for Server Components, which call the backend directly. In the browser, TanStack Query takes care of caching, loading and error states.
- **No passwords in the repository.** Credentials live in `.env` files ignored by git; `.env.example` files show the format.
