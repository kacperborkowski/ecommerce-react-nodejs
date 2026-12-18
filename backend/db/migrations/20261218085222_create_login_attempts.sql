-- migrate:up

-- Recent sign-in attempts per email, to stop password guessing: after a few
-- failed attempts the account can't be signed in to for a while (see
-- AuthService.login). A successful sign-in deletes the account's rows.
--
-- The email isn't a foreign key to users: attempts on emails without an
-- account count too, so the answer doesn't reveal which emails exist.
CREATE TABLE login_attempts (
  id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email        TEXT        NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "How many attempts for this email in the last 15 minutes?"
CREATE INDEX login_attempts_email_attempted_at_idx
  ON login_attempts (email, attempted_at);

-- migrate:down
DROP TABLE login_attempts;
