-- Gozaride database schema, v2: food delivery only.
--
-- Four users: customer, rider, restaurant, admin. Everything from the old
-- ride-hailing product (trips, SOS, trip sharing, non-food services) is gone.
-- Money is stored in USD (canonical) plus SSP at the rate captured on the order.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid() on older Postgres

-- ------------------------------------------------------------------ v2 migration
-- Existing databases are upgraded in place. Fresh databases have none of the
-- legacy objects below, so every statement is guarded by to_regclass.
DO $migration$
DECLARE c record;
BEGIN
  -- The old safety and trip-sharing features do not exist in a food app.
  IF to_regclass('public.trip_shares') IS NOT NULL THEN
    DROP TABLE trip_shares;
  END IF;
  IF to_regclass('public.safety_incidents') IS NOT NULL THEN
    DROP TABLE safety_incidents;
  END IF;

  -- Live locations used to hang off trips; re-point them at food orders.
  IF to_regclass('public.trip_locations') IS NOT NULL THEN
    IF to_regclass('public.delivery_locations') IS NOT NULL THEN
      DROP TABLE trip_locations;
    ELSE
      ALTER TABLE trip_locations DROP CONSTRAINT IF EXISTS trip_locations_trip_id_fkey;
      ALTER TABLE trip_locations DROP CONSTRAINT IF EXISTS trip_locations_driver_id_fkey;
      ALTER TABLE trip_locations RENAME COLUMN trip_id TO order_id;
      ALTER TABLE trip_locations RENAME COLUMN driver_id TO rider_id;
      ALTER TABLE trip_locations RENAME TO delivery_locations;
      DELETE FROM delivery_locations
       WHERE order_id NOT IN (SELECT id FROM shop_orders);
    END IF;
  END IF;

  -- Ratings and earnings used to reference trips. Trip-only rows cannot be
  -- mapped to an order, so they leave with the old product.
  IF to_regclass('public.ratings') IS NOT NULL THEN
    ALTER TABLE ratings DROP CONSTRAINT IF EXISTS ratings_trip_id_fkey;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'ratings' AND column_name = 'order_id') THEN
      ALTER TABLE ratings ADD COLUMN order_id uuid;
    END IF;
    DELETE FROM ratings WHERE order_id IS NULL;
    ALTER TABLE ratings DROP COLUMN IF EXISTS trip_id;
  END IF;

  IF to_regclass('public.earnings_history') IS NOT NULL THEN
    ALTER TABLE earnings_history DROP CONSTRAINT IF EXISTS earnings_history_trip_id_fkey;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'earnings_history' AND column_name = 'order_id') THEN
      ALTER TABLE earnings_history ADD COLUMN order_id uuid;
    END IF;
    DELETE FROM earnings_history WHERE order_id IS NULL;
    ALTER TABLE earnings_history DROP COLUMN IF EXISTS trip_id;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_name = 'earnings_history' AND column_name = 'driver_id')
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                        WHERE table_name = 'earnings_history' AND column_name = 'rider_id') THEN
      ALTER TABLE earnings_history RENAME COLUMN driver_id TO rider_id;
    END IF;
  END IF;

  IF to_regclass('public.transactions') IS NOT NULL THEN
    UPDATE transactions SET type = 'order_payment'
     WHERE type IN ('trip_payment', 'shop_payment');
  END IF;

  IF to_regclass('public.trips') IS NOT NULL THEN
    DROP TABLE trips;
  END IF;

  -- Bring the legacy table names into food-delivery vocabulary. Renaming a
  -- table keeps its foreign keys pointing at the renamed target.
  IF to_regclass('public.driver_profiles') IS NOT NULL
     AND to_regclass('public.rider_profiles') IS NULL THEN
    ALTER TABLE driver_profiles RENAME TO rider_profiles;
  END IF;

  IF to_regclass('public.shop_profiles') IS NOT NULL
     AND to_regclass('public.restaurant_profiles') IS NULL THEN
    ALTER TABLE shop_profiles RENAME TO restaurant_profiles;
    ALTER TABLE restaurant_profiles RENAME COLUMN shop_name TO restaurant_name;
  END IF;

  IF to_regclass('public.products') IS NOT NULL
     AND to_regclass('public.menu_items') IS NULL THEN
    ALTER TABLE products RENAME TO menu_items;
    ALTER TABLE menu_items RENAME COLUMN shop_id TO restaurant_id;
  END IF;

  IF to_regclass('public.shop_orders') IS NOT NULL
     AND to_regclass('public.orders') IS NULL THEN
    ALTER TABLE shop_orders RENAME TO orders;
    ALTER TABLE orders RENAME COLUMN shop_id TO restaurant_id;
    ALTER TABLE orders RENAME COLUMN driver_id TO rider_id;
  END IF;

  IF to_regclass('public.shop_order_items') IS NOT NULL
     AND to_regclass('public.order_items') IS NULL THEN
    ALTER TABLE shop_order_items RENAME TO order_items;
    ALTER TABLE order_items RENAME COLUMN product_id TO menu_item_id;
  END IF;

  -- Role values become the four product roles.
  IF to_regclass('public.users') IS NOT NULL THEN
    FOR c IN
      SELECT conname FROM pg_constraint
       WHERE conrelid = 'users'::regclass AND contype = 'c'
         AND pg_get_constraintdef(oid) LIKE '%role%'
    LOOP
      EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', c.conname);
    END LOOP;
    UPDATE users SET role = 'rider' WHERE role = 'driver';
    UPDATE users SET role = 'restaurant' WHERE role = 'shop';
    ALTER TABLE users ADD CONSTRAINT users_role_check
      CHECK (role IN ('customer', 'rider', 'restaurant', 'admin'));
  END IF;

  -- Payment ledger no longer carries trip payments.
  IF to_regclass('public.transactions') IS NOT NULL THEN
    FOR c IN
      SELECT conname FROM pg_constraint
       WHERE conrelid = 'transactions'::regclass AND contype = 'c'
         AND pg_get_constraintdef(oid) LIKE '%type%'
    LOOP
      EXECUTE format('ALTER TABLE transactions DROP CONSTRAINT %I', c.conname);
    END LOOP;
    ALTER TABLE transactions ADD CONSTRAINT transactions_type_check
      CHECK (type IN ('deposit', 'withdrawal', 'order_payment', 'commission',
                      'bonus', 'refund', 'convert', 'payout'));
  END IF;
END $migration$;

-- ---------------------------------------------------------------- users
CREATE TABLE IF NOT EXISTS users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text UNIQUE CHECK (email IS NULL OR email = lower(email)),
  password_hash    text NOT NULL,
  full_name        text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  phone            text CHECK (phone IS NULL OR char_length(phone) BETWEEN 6 AND 20),
  role             text NOT NULL CHECK (role IN ('customer', 'rider', 'restaurant', 'admin')),
  default_currency text NOT NULL DEFAULT 'usd' CHECK (default_currency IN ('usd', 'ssp')),
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_login_at    timestamptz,
  password_changed_at timestamptz,
  referral_code    text,
  referred_by      uuid REFERENCES users (id)
);

CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_uniq
  ON users (referral_code) WHERE referral_code IS NOT NULL;
-- One account per phone number, comparing the last 9 digits.
CREATE UNIQUE INDEX IF NOT EXISTS users_phone_digits_uniq
  ON users (right(regexp_replace(phone, '\D', '', 'g'), 9))
  WHERE phone IS NOT NULL;

-- ------------------------------------------------------- password resets
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  channel    text NOT NULL CHECK (channel IN ('email', 'sms')),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_user_idx ON password_reset_tokens (user_id);

-- -------------------------------------------------------- rider profiles
CREATE TABLE IF NOT EXISTS rider_profiles (
  user_id              uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  vehicle_type         text CHECK (vehicle_type IS NULL OR char_length(vehicle_type) <= 50),
  plate_number         text CHECK (plate_number IS NULL OR char_length(plate_number) <= 20),
  is_online            boolean NOT NULL DEFAULT false,
  latitude             double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude            double precision CHECK (longitude BETWEEN -180 AND 180),
  location_updated_at  timestamptz,
  rating_avg           numeric(3, 2) NOT NULL DEFAULT 0,
  rating_count         integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS rider_online_idx ON rider_profiles (is_online);

-- --------------------------------------------------- restaurant profiles
CREATE TABLE IF NOT EXISTS restaurant_profiles (
  user_id         uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  restaurant_name text NOT NULL CHECK (char_length(restaurant_name) BETWEEN 2 AND 120),
  address         text CHECK (address IS NULL OR char_length(address) <= 300),
  latitude        double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude       double precision CHECK (longitude BETWEEN -180 AND 180),
  is_open         boolean NOT NULL DEFAULT true,
  rating_avg      numeric(3, 2) NOT NULL DEFAULT 0,
  rating_count    integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Columns added after v1; safe on an upgraded database.
ALTER TABLE restaurant_profiles ADD COLUMN IF NOT EXISTS rating_avg numeric(3, 2) NOT NULL DEFAULT 0;
ALTER TABLE restaurant_profiles ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0;

-- ------------------------------------------------------ exchange rates
-- Admin-set. The current rate is the newest row; no seed row exists, so
-- orders cannot be priced until an admin sets a rate.
CREATE TABLE IF NOT EXISTS currency_rates (
  id           bigserial PRIMARY KEY,
  ssp_per_usd  numeric(14, 4) NOT NULL CHECK (ssp_per_usd > 0),
  set_by       uuid REFERENCES users (id),
  set_at       timestamptz NOT NULL DEFAULT now(),
  note         text CHECK (note IS NULL OR char_length(note) <= 300)
);

CREATE INDEX IF NOT EXISTS currency_rates_latest_idx ON currency_rates (set_at DESC);

-- ---------------------------------------------------------- menu items
CREATE TABLE IF NOT EXISTS menu_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  description     text CHECK (description IS NULL OR char_length(description) <= 2000),
  price_ssp       numeric(12, 2) NOT NULL CHECK (price_ssp >= 0),
  price_usd       numeric(10, 2) NOT NULL CHECK (price_usd >= 0),
  category        text NOT NULL CHECK (category IN ('main', 'side', 'drink', 'dessert', 'other')),
  image_url       text CHECK (image_url IS NULL OR char_length(image_url) <= 500),
  stock_quantity  integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS menu_items_restaurant_idx ON menu_items (restaurant_id, is_active);

-- -------------------------------------------------------------- orders
CREATE TABLE IF NOT EXISTS orders (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id              uuid NOT NULL REFERENCES users (id),
  customer_id                uuid NOT NULL REFERENCES users (id),
  rider_id                   uuid REFERENCES users (id),
  status                     text NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready_for_pickup',
                                                   'out_for_delivery', 'delivered', 'cancelled')),
  subtotal_ssp               numeric(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal_ssp >= 0),
  delivery_fee_ssp           numeric(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee_ssp >= 0),
  total_ssp                  numeric(12, 2) NOT NULL DEFAULT 0 CHECK (total_ssp >= 0),
  total_usd                  numeric(10, 2) NOT NULL DEFAULT 0 CHECK (total_usd >= 0),
  exchange_rate_ssp_per_usd  numeric(14, 4) NOT NULL CHECK (exchange_rate_ssp_per_usd > 0),
  commission_rate            numeric(4, 3) NOT NULL DEFAULT 0.200 CHECK (commission_rate BETWEEN 0 AND 1),
  tip_usd                    numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tip_usd >= 0),
  pickup_address             text CHECK (pickup_address IS NULL OR char_length(pickup_address) <= 300),
  delivery_address           text NOT NULL CHECK (char_length(delivery_address) BETWEEN 5 AND 300),
  pickup_lat                 double precision NOT NULL CHECK (pickup_lat BETWEEN -90 AND 90),
  pickup_lng                 double precision NOT NULL CHECK (pickup_lng BETWEEN -180 AND 180),
  delivery_lat               double precision NOT NULL CHECK (delivery_lat BETWEEN -90 AND 90),
  delivery_lng               double precision NOT NULL CHECK (delivery_lng BETWEEN -180 AND 180),
  notes                      text CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at                 timestamptz NOT NULL DEFAULT now(),
  confirmed_at               timestamptz,
  ready_at                   timestamptz,
  picked_up_at               timestamptz,
  delivered_at               timestamptz,
  cancelled_at               timestamptz,
  cancel_reason              text CHECK (cancel_reason IS NULL OR char_length(cancel_reason) <= 300)
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_rate numeric(4, 3) NOT NULL DEFAULT 0.200
  CHECK (commission_rate BETWEEN 0 AND 1);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tip_usd numeric(12, 2) NOT NULL DEFAULT 0
  CHECK (tip_usd >= 0);

CREATE INDEX IF NOT EXISTS orders_restaurant_idx ON orders (restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_rider_idx ON orders (rider_id, status);
CREATE INDEX IF NOT EXISTS orders_ready_idx ON orders (status, ready_at)
  WHERE status = 'ready_for_pickup';

CREATE TABLE IF NOT EXISTS order_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  menu_item_id    uuid NOT NULL REFERENCES menu_items (id),
  quantity        integer NOT NULL CHECK (quantity > 0),
  unit_price_ssp  numeric(12, 2) NOT NULL CHECK (unit_price_ssp >= 0),
  unit_price_usd  numeric(10, 2) NOT NULL CHECK (unit_price_usd >= 0),
  line_total_ssp  numeric(12, 2) NOT NULL CHECK (line_total_ssp >= 0),
  line_total_usd  numeric(10, 2) NOT NULL CHECK (line_total_usd >= 0)
);

CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

-- Live GPS samples while a rider is on a delivery.
CREATE TABLE IF NOT EXISTS delivery_locations (
  id           bigserial PRIMARY KEY,
  order_id     uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  rider_id     uuid NOT NULL REFERENCES users (id),
  latitude     double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude    double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  recorded_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS delivery_locations_order_idx ON delivery_locations (order_id, recorded_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'delivery_locations_order_id_fkey') THEN
    ALTER TABLE delivery_locations ADD CONSTRAINT delivery_locations_order_id_fkey
      FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE;
  END IF;
END $$;

-- -------------------------------------------------------------- ratings
-- One rating per rater per order. The ratee's role (rider or restaurant) is
-- read from users at query time.
CREATE TABLE IF NOT EXISTS ratings (
  id          bigserial PRIMARY KEY,
  order_id    uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  rater_id    uuid NOT NULL REFERENCES users (id),
  ratee_id    uuid NOT NULL REFERENCES users (id),
  stars       smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment     text CHECK (comment IS NULL OR char_length(comment) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- A customer may rate the rider and the restaurant on the same order.
CREATE UNIQUE INDEX IF NOT EXISTS ratings_order_rater_ratee_uniq
  ON ratings (order_id, rater_id, ratee_id);
CREATE INDEX IF NOT EXISTS ratings_ratee_idx ON ratings (ratee_id);

-- -------------------------------------------------------------- wallets
CREATE TABLE IF NOT EXISTS wallets (
  user_id      uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  ssp_balance  numeric(14, 2) NOT NULL DEFAULT 0 CHECK (ssp_balance >= 0),
  usd_balance  numeric(12, 2) NOT NULL DEFAULT 0 CHECK (usd_balance >= 0),
  loyalty_points integer NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE wallets ADD COLUMN IF NOT EXISTS loyalty_points integer NOT NULL DEFAULT 0
  CHECK (loyalty_points >= 0);

CREATE TABLE IF NOT EXISTS transactions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type             text NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'order_payment',
                                                  'commission', 'bonus', 'refund', 'convert', 'payout')),
  amount_ssp       numeric(14, 2) NOT NULL DEFAULT 0,
  amount_usd       numeric(12, 2) NOT NULL DEFAULT 0,
  currency_used    text NOT NULL CHECK (currency_used IN ('ssp', 'usd')),
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  description      text CHECK (description IS NULL OR char_length(description) <= 300),
  reference        text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Idempotency guard for Stripe callbacks and other external references.
CREATE UNIQUE INDEX IF NOT EXISTS transactions_reference_uniq
  ON transactions (reference) WHERE reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS transactions_user_idx ON transactions (user_id, created_at DESC);

-- ------------------------------------------------------ rider earnings
CREATE TABLE IF NOT EXISTS earnings_history (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id           uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  order_id           uuid REFERENCES orders (id) ON DELETE SET NULL,
  net_earnings_ssp   numeric(14, 2) NOT NULL,
  net_earnings_usd   numeric(12, 2) NOT NULL,
  tip_ssp            numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tip_ssp >= 0),
  tip_usd            numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tip_usd >= 0),
  paid_at            timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS earnings_order_uniq
  ON earnings_history (order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS earnings_rider_idx ON earnings_history (rider_id, paid_at DESC);

ALTER TABLE earnings_history ADD COLUMN IF NOT EXISTS tip_ssp numeric(14, 2) NOT NULL DEFAULT 0
  CHECK (tip_ssp >= 0);
ALTER TABLE earnings_history ADD COLUMN IF NOT EXISTS tip_usd numeric(12, 2) NOT NULL DEFAULT 0
  CHECK (tip_usd >= 0);

-- ------------------------------------------------------- notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title      text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body       text CHECK (body IS NULL OR char_length(body) <= 500),
  kind       text NOT NULL DEFAULT 'info',
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  endpoint   text NOT NULL UNIQUE,
  p256dh     text NOT NULL,
  auth       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);

-- --------------------------------------------------- referrals & loyalty
CREATE TABLE IF NOT EXISTS loyalty_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  points     integer NOT NULL,
  reason     text NOT NULL,
  ref        text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS loyalty_events_user_idx ON loyalty_events (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS referrals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  referee_id  uuid NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  reward_usd  numeric(12, 2) NOT NULL DEFAULT 0,
  points      integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON referrals (referrer_id, created_at DESC);

-- ------------------------------------------------------------- settings
CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL
);

INSERT INTO settings (key, value) VALUES ('commission_rate', '0.20')
ON CONFLICT (key) DO NOTHING;
