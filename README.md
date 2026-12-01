# Gozaride

Food delivery for South Sudan. Customers order from restaurants, riders deliver, and payment is cash on delivery.

## Roles

| Role         | Dashboard     | What they do                                                        |
| ------------ | ------------- | ------------------------------------------------------------------- |
| `customer`   | `/customer`   | Browse restaurants, build a cart, check out, track, rate and tip    |
| `rider`      | `/rider`      | Go online, take ready orders, share location, earn and request payouts |
| `restaurant` | `/restaurant` | Confirm and prepare orders, manage the menu, set location and hours |
| `admin`      | `/admin`      | Set the USD/SSP rate and commission, manage users and payouts       |

## Order lifecycle

`pending → confirmed → preparing → ready_for_pickup → out_for_delivery → delivered`

Customers can cancel while an order is `pending` or `confirmed`. Restaurants can cancel before pickup. Riders mark `delivered` once cash is collected.

## Setup

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL and JWT_SECRET
npm run db:schema            # apply src/database/schema.sql (idempotent)
node scripts/create-admin.mjs
npm run dev
```

Admins are created with `scripts/create-admin.mjs`. Sign-up only allows customers, riders and restaurants.

## Scripts

- `npm run dev` / `npm run build` / `npm start`
- `npm run typecheck`, `npm run lint`
- `npm run test:smoke` runs the end-to-end food delivery test against a running server (`BASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

## Money

Prices are stored in USD and converted to SSP at the admin-set rate, which is kept as history. Delivery fees are `$1.50` plus `$0.40` per km. Commission is taken from the delivery fee only and stored on each order. Rider earnings are credited to the wallet on delivery and paid out by an admin.
