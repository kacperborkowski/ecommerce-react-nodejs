-- migrate:up

-- Products a signed-in user saved for later. Only for accounts: unlike the
-- cart, a guest has nowhere to keep it between devices.
CREATE TABLE wishlist_items (
  -- Deleting an account deletes its wishlist
  user_id    INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Products are hidden, never deleted, so this always points somewhere
  product_id INTEGER     NOT NULL REFERENCES products (id),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- A product is on a wishlist at most once: adding it again changes nothing
  PRIMARY KEY (user_id, product_id)
);

-- migrate:down
DROP TABLE wishlist_items;
