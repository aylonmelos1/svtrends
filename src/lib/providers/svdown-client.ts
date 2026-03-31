import type { TrendingKeyword } from "../../domain/types";
import { env } from "../config/env";
import { ConfigError } from "../errors";
import { fetchJson } from "../http/fetch-json";
import { logger } from "../logger";
import { mockTrendingKeywords } from "./mock-data";

type SvdownTokenResponse = {
  access_token?: string;
  expires_in?: number;
  data?: {
    access_token?: string;
    expires_in?: number;
  };
};

type SvdownTrendingResponse = {
  keywords?: Array<string | { keyword?: string; rank?: number; term?: string; name?: string }>;
  data?:
    | Array<string | { keyword?: string; rank?: number; term?: string; name?: string }>
    | {
        keywords?: Array<string | { keyword?: string; rank?: number; term?: string; name?: string }>;
        updatedAt?: string;
        updated_at?: string;
        source?: string;
      };
};

type CachedToken = {
  accessToken: string;
  expiresAt: number;
  cacheKey: string;
};

let cachedToken: CachedToken | null = null;

const normalizeBaseUrl = (value: string): string => value.trim().replace(/\/+$/, "");

const buildUrl = (baseOrUrl: string, suffix: string): string => {
  const normalized = normalizeBaseUrl(baseOrUrl);
  return normalized.endsWith(suffix) ? normalized : `${normalized}${suffix}`;
};

export class SvdownClient {
  async getTrendingKeywords(limit: number): Promise<TrendingKeyword[]> {
    if (env.useMockProviders) {
      return mockTrendingKeywords.slice(0, limit);
    }

    const token = await this.getAccessToken();
    const url = env.svdown.trendingUrl
      ? buildUrl(env.svdown.trendingUrl, "")
      : this.getTrendingUrl();

    const payload = await fetchJson<SvdownTrendingResponse>(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    const data = payload.data;
    const rows = Array.isArray(data)
      ? data
      : payload.keywords ?? data?.keywords ?? [];

    const keywords = rows
      .map((row, index) => {
        if (typeof row === "string") {
          return {
            keyword: row.trim(),
            rank: index + 1,
            source: "live" as const,
          };
        }

        return {
          keyword:
            row.keyword?.trim() ??
            row.term?.trim() ??
            row.name?.trim() ??
            "",
          rank: row.rank ?? index + 1,
          source: "live" as const,
        };
      })
      .filter((row) => row.keyword.length > 0)
      .slice(0, limit);

    logger.info("Fetched trending keywords from SVDown.", {
      total: keywords.length,
    });

    return keywords;
  }

  private async getAccessToken(): Promise<string> {
    const { clientId, clientSecret, tokenUrl } = env.svdown;

    if (!clientId || !clientSecret || !tokenUrl) {
      throw new ConfigError(
        "SVDown credentials are incomplete. Set SVDOWN_CLIENT_ID, SVDOWN_CLIENT_SECRET and SVDOWN_TOKEN_URL.",
      );
    }

    const normalizedTokenUrl = buildUrl(tokenUrl, "/auth/token");
    const cacheKey = `${normalizedTokenUrl}:${clientId}`;

    if (cachedToken && cachedToken.cacheKey === cacheKey && cachedToken.expiresAt > Date.now() + 60_000) {
      return cachedToken.accessToken;
    }

    const payload = await fetchJson<SvdownTokenResponse>(normalizedTokenUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    const accessToken = payload.data?.access_token ?? payload.access_token;

    if (!accessToken) {
      throw new ConfigError("SVDown token response did not include access_token.");
    }

    const expiresIn = payload.data?.expires_in ?? payload.expires_in ?? 3600;
    cachedToken = {
      accessToken,
      expiresAt: Date.now() + expiresIn * 1000,
      cacheKey,
    };

    return accessToken;
  }

  private getTrendingUrl(): string {
    const { tokenUrl } = env.svdown;

    if (!tokenUrl) {
      throw new ConfigError("SVDOWN_TOKEN_URL is required when mock mode is off.");
    }

    return buildUrl(tokenUrl, "/keywords/trending/shopee");
  }
}
