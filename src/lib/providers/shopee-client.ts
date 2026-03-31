import type { ProviderProduct } from "../../domain/types";
import { env } from "../config/env";
import { ConfigError } from "../errors";
import { fetchJson } from "../http/fetch-json";
import { logger } from "../logger";
import { mockProductsByKeyword } from "./mock-data";
import {
  buildShopeeAuthorizationHeader,
  getShopeeCredentials,
} from "./shopee-auth";

type ShopeeSearchResponse = {
  data?: {
    productOfferV2?: {
      nodes?: Array<Record<string, unknown>>;
    };
  };
  errors?: Array<{
    message?: string;
    extensions?: {
      message?: string;
    };
  }>;
};

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
};

const toString = (value: unknown): string | undefined => {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return undefined;
};

export class ShopeeClient {
  async searchProducts(
    keyword: string,
    limit: number,
    page = 1,
  ): Promise<ProviderProduct[]> {
    if (env.useMockProviders) {
      const start = Math.max(0, page - 1) * limit;
      return (mockProductsByKeyword[keyword] ?? []).slice(start, start + limit);
    }

    const apiBaseUrl = env.shopee.apiBaseUrl;
    const { partnerId, partnerKey } = getShopeeCredentials();
    const payload = this.buildProductOfferPayload(keyword, limit, page);

    if (!apiBaseUrl) {
      throw new ConfigError("SHOPEE_API_BASE_URL is required when mock mode is off.");
    }

    const response = await fetchJson<ShopeeSearchResponse>(apiBaseUrl, {
      method: "POST",
      headers: {
        Authorization: buildShopeeAuthorizationHeader(partnerId, partnerKey, payload),
        "content-type": "application/json",
      },
      body: payload,
    });

    if (response.errors?.length) {
      const firstError = response.errors[0];
      throw new Error(
        firstError.extensions?.message ??
          firstError.message ??
          "Shopee returned a GraphQL error.",
      );
    }

    const rows = response.data?.productOfferV2?.nodes ?? [];
    const normalized = rows
      .map((row) => this.normalizeProduct(keyword, row))
      .filter((row): row is ProviderProduct => row !== null);

    logger.info("Fetched products from Shopee.", {
      keyword,
      total: normalized.length,
    });

    return normalized;
  }

  private buildProductOfferPayload(keyword: string, limit: number, page: number): string {
    return JSON.stringify({
      query: `
        query ProductOffer($keyword: String!, $page: Int!, $limit: Int!) {
          productOfferV2(
            keyword: $keyword
            listType: 2
            sortType: 2
            page: $page
            limit: $limit
          ) {
            nodes {
              itemId
              productName
              productLink
              offerLink
              imageUrl
              priceMin
              priceMax
              priceDiscountRate
              sales
              ratingStar
              commissionRate
              sellerCommissionRate
              shopeeCommissionRate
              commission
              shopId
              shopName
            }
          }
        }
      `.replace(/\s+/g, " ").trim(),
      variables: {
        keyword,
        page,
        limit,
      },
    });
  }

  private normalizeProduct(
    keyword: string,
    row: Record<string, unknown>,
  ): ProviderProduct | null {
    const id = toString(row.itemId) ?? toString(row.productId) ?? toString(row.id);
    const title = toString(row.productName) ?? toString(row.title) ?? toString(row.name);
    const imageUrl = toString(row.imageUrl) ?? toString(row.image);
    const productUrl = toString(row.productLink) ?? toString(row.productUrl) ?? toString(row.url);
    const affiliateUrl =
      toString(row.offerLink) ??
      toString(row.affiliateUrl) ??
      toString(row.trackingUrl) ??
      productUrl;

    if (!id || !title || !imageUrl || !productUrl || !affiliateUrl) {
      return null;
    }

    return {
      id,
      keyword,
      title,
      imageUrl,
      productUrl,
      affiliateUrl,
      canonicalUrl: toString(row.canonicalUrl) ?? productUrl,
      shopName: toString(row.shopName),
      shopId: toString(row.shopId),
      price: toNumber(row.priceMin) ?? toNumber(row.price),
      originalPrice: toNumber(row.priceMax) ?? toNumber(row.originalPrice),
      discountPercent: toNumber(row.priceDiscountRate) ?? toNumber(row.discountPercent),
      ratingStar: toNumber(row.ratingStar) ?? toNumber(row.rating),
      sales: toNumber(row.sales),
      commissionRate: this.normalizeRatePercentage(
        toNumber(row.commissionRate) ??
          toNumber(row.sellerCommissionRate) ??
          toNumber(row.shopeeCommissionRate),
      ),
      commissionValue: toNumber(row.commission) ?? toNumber(row.commissionValue),
      currency: toString(row.currency) ?? "BRL",
      isValid: true,
      fetchedAt: new Date().toISOString(),
    };
  }

  private normalizeRatePercentage(value: number | undefined): number | undefined {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return undefined;
    }

    return value * 100;
  }
}
