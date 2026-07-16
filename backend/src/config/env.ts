import 'dotenv/config';

// -----------------------------------------------------------------------
// Helper — reads an env var and throws a descriptive error if missing
// -----------------------------------------------------------------------
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `[config/env] Missing required environment variable: "${name}". ` +
        `Copy .env.example to .env and fill in all values.`
    );
  }
  return value;
}

function requireEnvInt(name: string): number {
  const raw = requireEnv(name);
  const parsed = parseInt(raw, 10);
  if (isNaN(parsed)) {
    throw new Error(
      `[config/env] Environment variable "${name}" must be an integer, got: "${raw}"`
    );
  }
  return parsed;
}

// -----------------------------------------------------------------------
// Typed config object — validated eagerly at startup
// -----------------------------------------------------------------------
const config = {
  // Salesforce
  sf: {
    loginUrl: requireEnv('SF_LOGIN_URL'),
    clientId: requireEnv('SF_CLIENT_ID'),
    username: requireEnv('SF_USERNAME'),
    privateKeyBase64: requireEnv('SF_PRIVATE_KEY_BASE64'),
    defaultAccountOwnerId: requireEnv('DEFAULT_ACCOUNT_OWNER_ID'),
  },

  // JWT
  jwt: {
    secret: requireEnv('JWT_SECRET'),
    expiry: process.env['JWT_EXPIRY'] ?? '15m',
    refreshExpiry: process.env['REFRESH_TOKEN_EXPIRY'] ?? '7d',
    recoveryExpiry: process.env['RECOVERY_TOKEN_EXPIRY'] ?? '15m',
  },

  // OTP / Lockout
  otp: {
    expiryMinutes: requireEnvInt('OTP_EXPIRY_MINUTES'),
    lockoutThreshold: requireEnvInt('LOCKOUT_THRESHOLD'),
    lockoutDurationMinutes: requireEnvInt('LOCKOUT_DURATION_MINUTES'),
  },

  // CORS
  cors: {
    origin: requireEnv('CORS_ORIGIN'),
  },

  // Email / SMTP
  email: {
    from: requireEnv('EMAIL_FROM'),
    smtp: {
      host: requireEnv('SMTP_HOST'),
      port: requireEnvInt('SMTP_PORT'),
      user: requireEnv('SMTP_USER'),
      pass: requireEnv('SMTP_PASS'),
    },
  },

  // Server
  server: {
    port: parseInt(process.env['PORT'] ?? '4000', 10),
    nodeEnv: process.env['NODE_ENV'] ?? 'development',
    isProduction: process.env['NODE_ENV'] === 'production',
  },
} as const;

export default config;
