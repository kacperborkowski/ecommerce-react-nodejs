-- migrate:up

-- The account a cart belongs to. NULL for a guest cart, which is found by the
-- id in the cartId cookie instead.
--
-- UNIQUE: an account has at most one cart, so every device the user signs in
-- on shows the same cart. (UNIQUE allows many NULLs, so guest carts are fine.)
-- ON DELETE CASCADE: deleting an account deletes its cart too.
ALTER TABLE carts
  ADD COLUMN user_id INTEGER UNIQUE REFERENCES users (id) ON DELETE CASCADE;

-- migrate:down
ALTER TABLE carts DROP COLUMN user_id;
