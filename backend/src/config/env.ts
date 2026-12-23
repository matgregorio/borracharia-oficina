import dotenv from 'dotenv';

dotenv.config();

function normalizePgUrl(raw: string): string {
  // Compatibilidade com SQLAlchemy URL (postgresql+psycopg:// -> postgresql://)
  return raw.replace(/^postgresql\+psycopg:\/\//i, 'postgresql://');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || process.env.APP_ENV || 'development',
  port: Number(process.env.PORT || 8000),
  databaseUrl: normalizePgUrl(
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/borracharia'
  ),
  jwtSecret: process.env.JWT_SECRET_KEY || 'dev-only-change-in-production-32chars-min',
  jwtExpiresInMinutes: Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 60),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  authGoogleOnly:
    process.env.AUTH_GOOGLE_ONLY === 'true' ||
    (process.env.NODE_ENV || process.env.APP_ENV || 'development') === 'production',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  corsOrigins: (
    process.env.CORS_ORIGINS ||
    'http://localhost:8081,http://localhost:5173,http://localhost:19006'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
