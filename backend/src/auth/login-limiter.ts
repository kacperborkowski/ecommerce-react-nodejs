import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';

// At most 5 sign-in attempts per email in 15 minutes. With a strong enough
// password that's far too few to guess it; for a person who mistyped, it's
// plenty, and the block lifts by itself.
export const MAX_ATTEMPTS = 5;
export const WINDOW_MINUTES = 15;

// 429 Too Many Requests, with how long to wait (for the Retry-After header)
export class TooManyLoginAttemptsException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    const minutes = Math.ceil(retryAfterSeconds / 60);
    super(
      `Too many sign-in attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

// Why per email and not per IP address: in this project the shop's requests
// reach the backend through Next.js, so every visitor has the same address,
// and the X-Forwarded-For header that could carry the real one is passed on
// unchecked from the browser (anyone can set it). A per-IP limit would either
// block everyone at once or be easy to get around. Behind a real reverse proxy
// (nginx, a CDN) that sets the client's address, a per-IP limit would be added
// next to this one, against guessing one password for many accounts.
@Injectable()
export class LoginLimiter {
  constructor(private readonly db: DatabaseService) {}

  // Records a sign-in attempt, or refuses it when there were too many lately.
  //
  // Attempts for the same email are handled one at a time. Without that, 100
  // attempts arriving at the same moment could all count "0 so far" and pass.
  // pg_advisory_xact_lock(key) is a lock on a number (here made from the
  // email): a second transaction asking for the same number waits until the
  // first one ends. Other emails get other numbers, so they don't wait.
  // The password is checked after this, outside the lock, so the lock is held
  // only for these two short queries.
  async recordAttempt(email: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `login:${email}`,
      ]);

      const [{ count, oldest }] = await tx.query<{
        count: number;
        oldest: Date | null;
      }>(
        `SELECT count(*)::int AS count, min(attempted_at) AS oldest
         FROM login_attempts
         WHERE email = $1
           AND attempted_at > now() - make_interval(mins => $2)`,
        [email, WINDOW_MINUTES],
      );

      if (count >= MAX_ATTEMPTS && oldest) {
        // Refused attempts aren't saved: an attacker who keeps trying doesn't
        // fill the table, and the block ends 15 minutes after the oldest
        // attempt, not after the newest
        const unblockAt = oldest.getTime() + WINDOW_MINUTES * 60_000;
        throw new TooManyLoginAttemptsException(
          Math.max(1, Math.ceil((unblockAt - Date.now()) / 1000)),
        );
      }

      await tx.query('INSERT INTO login_attempts (email) VALUES ($1)', [email]);
    });
  }

  // After a successful sign-in the earlier attempts no longer matter.
  // Old attempts of other emails are cleaned up here too, now and then.
  async clear(email: string): Promise<void> {
    await this.db.query(
      `DELETE FROM login_attempts
       WHERE email = $1 OR attempted_at < now() - interval '1 day'`,
      [email],
    );
  }
}
