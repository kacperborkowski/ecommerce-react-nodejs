-- migrate:up

-- The account that placed the order. NULL for guest orders, which stay
-- possible. If the account is deleted, its orders stay (the shop still needs
-- them) and just lose the link: ON DELETE SET NULL.
ALTER TABLE orders
  ADD COLUMN user_id INTEGER REFERENCES users (id) ON DELETE SET NULL;

-- For "my orders, newest first": the database finds one user's orders
-- already sorted, without reading the whole table
CREATE INDEX orders_user_id_created_at_idx ON orders (user_id, created_at DESC);

-- migrate:down
DROP INDEX orders_user_id_created_at_idx;
ALTER TABLE orders DROP COLUMN user_id;
