-- migrate:up

-- What a user may do. Everyone who signs up is a customer. An admin can also
-- manage products and orders in the admin panel. Admins are made only with
-- `npm run admin:grant -- email` (see db/grant-admin.mjs), never through the API.
ALTER TABLE users
  ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'admin'));

-- migrate:down
ALTER TABLE users DROP COLUMN role;
