const crypto = require('crypto');
const db = require('./database');

// The secret below was previously committed to this public repository and must
// never be trusted again. Any environment still configured with it is ignored.
const LEGACY_SECRET = 'food_ordering_secret_key_2024';
const MIN_SECRET_LENGTH = 32;

let cachedSecret = null;
let pending = null;

async function loadSecret() {
  const envSecret = (process.env.JWT_SECRET || '').trim();
  if (envSecret && envSecret !== LEGACY_SECRET && envSecret.length >= MIN_SECRET_LENGTH) {
    return envSecret;
  }

  // No usable environment secret: generate one and persist it in the database.
  // This keeps signing material out of the repository and rotates it away from
  // any value that was ever exposed in source control.
  await db.query(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'
  );

  const existing = await db.query(
    "SELECT value FROM app_settings WHERE key = 'jwt_secret'"
  );
  if (existing.rows.length > 0) {
    return existing.rows[0].value;
  }

  const generated = crypto.randomBytes(48).toString('hex');
  await db.query(
    "INSERT INTO app_settings (key, value) VALUES ('jwt_secret', $1) ON CONFLICT (key) DO NOTHING",
    [generated]
  );

  const stored = await db.query(
    "SELECT value FROM app_settings WHERE key = 'jwt_secret'"
  );
  return stored.rows[0].value;
}

/**
 * Returns the JWT signing secret. Resolved once per process and cached.
 */
async function getJwtSecret() {
  if (cachedSecret) return cachedSecret;
  if (!pending) {
    pending = loadSecret()
      .then((secret) => {
        cachedSecret = secret;
        return secret;
      })
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

module.exports = { getJwtSecret };
