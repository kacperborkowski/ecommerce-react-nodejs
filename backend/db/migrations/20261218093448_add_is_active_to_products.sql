-- migrate:up

-- Whether the shop shows and sells the product. Products are hidden instead of
-- deleted: orders point to the products that were bought (order_items), and
-- the order history has to keep working. Existing products stay visible.
ALTER TABLE products
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;

-- migrate:down
ALTER TABLE products DROP COLUMN is_active;
