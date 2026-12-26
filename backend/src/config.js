import crypto from 'node:crypto';

/**
 * Runtime configuration loaded strictly from environment variables.
 * Never hardcode production secrets in source code.
 */
export function loadConfig(env = process.env) {
  const isProd = env.NODE_ENV === 'production';

  const requireSecret = (name, minBytes = 32) => {
    const val = env[name];
    if (val && Buffer.byteLength(val, 'utf8') >= minBytes) return val;
    if (isProd) {
      throw new Error(`Missing or weak required secret env var: ${name} (min ${minBytes} bytes)`);
    }
    // Ephemeral CSPRNG secret for local dev/test only (invalidated on restart)
    return crypto.randomBytes(minBytes).toString('hex');
  };

  const allowedOrigins = (env.CORS_ALLOWED_ORIGINS || 'https://vexona.app,http://localhost:4174')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv: env.NODE_ENV || 'development',
    port: Number(env.PORT || 8080),
    jwtSecret: requireSecret('JWT_SIGNING_SECRET', 32),
    mediaSignSecret: requireSecret('MEDIA_SIGNING_SECRET', 32),
    voiceSignSecret: requireSecret('VOICE_SIGNING_SECRET', 32),
    webhookSecret: requireSecret('PAYMENT_WEBHOOK_SECRET', 32),
    // 32-byte key for AES-256-GCM field encryption at rest
    dataEncKey: env.DATA_ENCRYPTION_KEY_HEX
      ? Buffer.from(env.DATA_ENCRYPTION_KEY_HEX, 'hex')
      : crypto.randomBytes(32),
    accessTokenTtlSec: Number(env.ACCESS_TOKEN_TTL_SEC || 15 * 60), // 15 min
    refreshTokenTtlSec: Number(env.REFRESH_TOKEN_TTL_SEC || 7 * 24 * 60 * 60), // 7 days
    signedUrlTtlSec: Number(env.SIGNED_URL_TTL_SEC || 300), // 5 min
    voiceTokenTtlSec: Number(env.VOICE_TOKEN_TTL_SEC || 120), // 2 min
    dailyWithdrawalLimitOrbs: Number(env.DAILY_WITHDRAWAL_LIMIT_ORBS || 5000),
    dualControlThresholdOrbs: Number(env.DUAL_CONTROL_THRESHOLD_ORBS || 1000),
    allowedOrigins,
    maxJsonBytes: Number(env.MAX_JSON_BYTES || 64 * 1024),
    maxMediaBytes: Number(env.MAX_MEDIA_BYTES || 5 * 1024 * 1024),
    jwtIssuer: 'vexona-api',
    jwtAudience: 'vexona-clients',
  });
}
