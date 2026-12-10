'use strict';

const { PrismaClient, Prisma } = require('@prisma/client');

const buildDatabaseUrl = () => {
  if (process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim()) {
    return String(process.env.DATABASE_URL).trim();
  }

  const dbUser = String(process.env.DB_USER || '').trim();
  const dbHost = String(process.env.DB_HOST || 'localhost').trim();
  const dbName = String(process.env.DB_NAME || '').trim();
  const dbPassword = String(process.env.DB_PASSWORD || '').trim();
  const dbPort = Number(process.env.DB_PORT || 5440);

  if (!dbUser || !dbName || !dbPassword) {
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) {
      return undefined;
    }
    throw new Error('Thiếu DATABASE_URL hoặc DB_USER, DB_NAME, DB_PASSWORD trong .env');
  }

  return `postgresql://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${encodeURIComponent(dbName)}?schema=public`;
};

const databaseUrl = buildDatabaseUrl();

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prismaClient ||
  new PrismaClient(
    databaseUrl
      ? {
          datasources: {
            db: { url: databaseUrl },
          },
        }
      : undefined
  );

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prismaClient = prisma;
}

const isPrismaDecimal = (value) => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  if (Prisma && Prisma.Decimal && typeof Prisma.Decimal.isDecimal === 'function') {
    if (Prisma.Decimal.isDecimal(value)) {
      return true;
    }
  }
  return value.constructor?.name === 'Decimal' && typeof value.toNumber === 'function';
};

const toNumber = (value, fallback = null) => {
  if (value === null || value === undefined) {
    return fallback;
  }
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (isPrismaDecimal(value)) {
    return Number(value.toString());
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

/**
 * Chuẩn hóa dữ liệu trả về từ Prisma (Decimal, BigInt) về primitive JS
 * để đảm bảo 100% tương thích JSON cho mobile-app và các client.
 */
const normalizePrismaResult = (value) => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (value instanceof Date) {
    return value;
  }
  if (isPrismaDecimal(value)) {
    return Number(value.toString());
  }
  if (Array.isArray(value)) {
    return value.map(normalizePrismaResult);
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = normalizePrismaResult(val);
    }
    return out;
  }
  return value;
};

module.exports = {
  prisma,
  Prisma,
  toNumber,
  normalizePrismaResult,
  buildDatabaseUrl,
};
