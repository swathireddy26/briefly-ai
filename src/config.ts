import 'dotenv/config';
import type { StringValue } from 'ms';

function env(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export const CONFIG = {
  PORT: parseInt(process.env.PORT ?? '3000', 10),
  IS_PRODUCTION,

  DB_HOST: env('DB_HOST'),
  DB_PORT: parseInt(env('DB_PORT'), 10),
  DB_USER: env('DB_USER'),
  DB_PASSWORD: env('DB_PASSWORD'),
  DB_NAME: env('DB_NAME'),
  DB_SYNCHRONIZE: !IS_PRODUCTION && process.env.DB_SYNCHRONIZE === 'true',
  DB_SSL: IS_PRODUCTION || process.env.DB_SSL === 'true',

  JWT_SECRET: env('JWT_SECRET'),
  JWT_EXPIRES_IN: (process.env.JWT_EXPIRES_IN ?? '7d') as StringValue,

  NEWS_API_KEY: env('NEWS_API_KEY'),
  ANTHROPIC_API_KEY: env('ANTHROPIC_API_KEY'),
} as const;
