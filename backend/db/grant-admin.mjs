// Gives an existing account the admin role (or takes it away):
//   npm run admin:grant -- jan@example.com
//   npm run admin:grant -- jan@example.com --revoke
//
// There is no API for this on purpose: if an endpoint could make admins, a
// bug in it could let anyone become one. Only someone with access to the
// database (the .env file) can run this script.
import pg from 'pg';

const [email, flag] = process.argv.slice(2);
const revoke = flag === '--revoke';

if (!email || (flag && !revoke)) {
  console.error('Usage: npm run admin:grant -- <email> [--revoke]');
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env first.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  // Emails are saved in lower case (see RegisterDto)
  const { rows } = await client.query(
    'UPDATE users SET role = $2 WHERE email = $1 RETURNING email, role',
    [email.trim().toLowerCase(), revoke ? 'customer' : 'admin'],
  );

  if (rows.length === 0) {
    console.error(`No account with the email ${email}. Sign up in the shop first.`);
    process.exitCode = 1;
  } else {
    console.log(`${rows[0].email} is now: ${rows[0].role}`);
  }
} finally {
  await client.end();
}
