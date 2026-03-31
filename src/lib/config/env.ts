import dotenv from "dotenv";

import { ConfigError } from "../errors";

dotenv.config();

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseNumberWithMin = (
  value: string | undefined,
  fallback: number,
  minimum: number,
): number => Math.max(parseNumber(value, fallback), minimum);

const valueOrUndefined = (value: string | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parseNumber(process.env.PORT, 4000),
  appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:4000",
  databaseUrl: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  useMockProviders: (process.env.USE_MOCK_PROVIDERS ?? "true") === "true",
  keywordLimit: parseNumber(process.env.GALLERY_KEYWORD_LIMIT, 20),
  productsPerKeyword: parseNumberWithMin(
    process.env.GALLERY_PRODUCTS_PER_KEYWORD,
    10,
    10,
  ),
  pageSizeDefault: parseNumber(process.env.GALLERY_PAGE_SIZE_DEFAULT, 24),
  pageSizeMax: parseNumber(process.env.GALLERY_PAGE_SIZE_MAX, 60),
  trackingCookieName: process.env.TRACKING_COOKIE_NAME ?? "svtrk",
  trackingCookieMaxAgeSeconds: parseNumber(
    process.env.TRACKING_COOKIE_MAX_AGE_SECONDS,
    60 * 60 * 24 * 30,
  ),
  internalAdminToken: valueOrUndefined(process.env.INTERNAL_ADMIN_TOKEN),
  svdown: {
    clientId: valueOrUndefined(process.env.SVDOWN_CLIENT_ID),
    clientSecret: valueOrUndefined(process.env.SVDOWN_CLIENT_SECRET),
    tokenUrl: valueOrUndefined(process.env.SVDOWN_TOKEN_URL),
    trendingUrl: valueOrUndefined(process.env.SVDOWN_TRENDING_URL),
  },
  shopee: {
    partnerId:
      valueOrUndefined(process.env.SHOPEE_PARTNER_ID) ??
      valueOrUndefined(process.env.SHOPEE_APP_ID),
    partnerKey:
      valueOrUndefined(process.env.SHOPEE_PARTNER_KEY) ??
      valueOrUndefined(process.env.SHOPEE_SECRET),
    apiBaseUrl:
      valueOrUndefined(process.env.SHOPEE_API_BASE_URL) ??
      "https://open-api.affiliate.shopee.com.br/graphql",
  },
};

export const assertAdminToken = (): string => {
  if (!env.internalAdminToken) {
    throw new ConfigError("INTERNAL_ADMIN_TOKEN is required for admin refresh.");
  }

  return env.internalAdminToken;
};
