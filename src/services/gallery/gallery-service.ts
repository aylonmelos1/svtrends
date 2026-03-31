import { getTrendingKeywordSlotForDate } from "../../domain/trending-keyword-slots";
import type {
  GalleryFilters,
  GalleryResponse,
  ProductCard,
  ProviderProduct,
  TrendingKeyword,
} from "../../domain/types";
import { MemoryCache } from "../../lib/cache/memory-cache";
import { env } from "../../lib/config/env";
import { logger } from "../../lib/logger";
import { ShopeeClient } from "../../lib/providers/shopee-client";
import { SvdownClient } from "../../lib/providers/svdown-client";
import { GalleryRefreshRunRepository } from "../../repositories/gallery-refresh-run-repository";
import { ProductRepository } from "../../repositories/product-repository";
import { TrendingKeywordSnapshotRepository } from "../../repositories/trending-keyword-snapshot-repository";
import { applyGalleryFilters } from "./gallery-filters";

const cache = new MemoryCache();
const GALLERY_CACHE_KEY = "gallery:consolidated";
const GALLERY_CACHE_TTL_MS = 5 * 60 * 1000;

const normalizeProduct = (product: ProviderProduct): ProductCard => ({
  ...product,
  isValid: product.isValid ?? true,
  fetchedAt: product.fetchedAt ?? new Date().toISOString(),
});

const dedupeProducts = (products: ProductCard[]): ProductCard[] => {
  const seen = new Set<string>();

  return products.filter((product) => {
    const dedupeKey =
      product.id ||
      product.canonicalUrl ||
      `${product.title.toLowerCase()}::${product.shopName ?? ""}::${product.imageUrl}`;

    if (seen.has(dedupeKey)) {
      return false;
    }

    seen.add(dedupeKey);
    return true;
  });
};

const isProductValid = (product: ProductCard): boolean =>
  Boolean(
    product.id &&
    product.title &&
    product.imageUrl &&
    product.affiliateUrl &&
    product.productUrl &&
    (product.price ?? 0) > 0,
  );

const buildFallbackKeywords = (products: ProductCard[]): TrendingKeyword[] =>
  Array.from(new Set(products.map((product) => product.keyword))).map((keyword, index) => ({
    keyword,
    rank: index + 1,
    source: "fallback",
  }));

export class GalleryService {
  constructor(
    private readonly svdownClient = new SvdownClient(),
    private readonly shopeeClient = new ShopeeClient(),
    private readonly refreshRunRepository = new GalleryRefreshRunRepository(),
    private readonly productRepository = new ProductRepository(),
    private readonly trendingKeywordSnapshotRepository = new TrendingKeywordSnapshotRepository(),
  ) { }

  async getGallery(filters: GalleryFilters): Promise<GalleryResponse> {
    const cached = cache.get<GalleryResponse>(GALLERY_CACHE_KEY);

    if (cached) {
      return applyGalleryFilters(
        {
          ...cached,
          meta: {
            ...cached.meta,
            cacheHit: true,
            source: "cache",
          },
        },
        filters,
      );
    }

    const live = await this.refreshGallery("live");
    return applyGalleryFilters(live, filters);
  }

  async refreshGallery(
    source: "live" | "fallback" = "live",
    options?: {
      captureSlot?: import("../../domain/trending-keyword-slots").TrendingKeywordSlot;
      referenceDate?: Date;
    },
  ): Promise<GalleryResponse> {
    const refreshRun = await this.refreshRunRepository.create(source);
    const referenceDate = options?.referenceDate ?? new Date();
    const captureSlot = options?.captureSlot ?? getTrendingKeywordSlotForDate(referenceDate);

    try {
      const keywords = await this.svdownClient.getTrendingKeywords(env.keywordLimit);
      const productsByKeyword = await Promise.all(
        keywords.map((item) =>
          this.shopeeClient.searchProducts(item.keyword, env.productsPerKeyword),
        ),
      );

      const merged = dedupeProducts(
        productsByKeyword.flat().map(normalizeProduct).filter((product) => {
          const valid = isProductValid(product);
          return valid && product.isValid;
        }),
      );

      await this.trendingKeywordSnapshotRepository.replaceForSlot(
        keywords,
        refreshRun.id,
        captureSlot,
        referenceDate,
      );
      await this.productRepository.replaceAll(merged, refreshRun.id);
      await this.refreshRunRepository.markCompleted(
        refreshRun.id,
        keywords.length,
        merged.length,
      );

      const response = this.buildResponse(
        keywords,
        merged,
        source === "fallback" ? "fallback" : "live",
      );

      cache.set(GALLERY_CACHE_KEY, response, GALLERY_CACHE_TTL_MS);
      return response;
    } catch (error) {
      logger.error("Failed to refresh gallery.", { error });

      await this.refreshRunRepository.markFailed(
        refreshRun.id,
        error instanceof Error ? error.message : "Unknown error",
      );

      const products = await this.productRepository.findAll();

      if (products.length === 0) {
        throw error;
      }

      const response = this.buildResponse(
        buildFallbackKeywords(products),
        products,
        "fallback",
      );

      cache.set(GALLERY_CACHE_KEY, response, GALLERY_CACHE_TTL_MS);
      return response;
    }
  }

  async searchShopeeKeyword(
    keyword: string,
    filters: GalleryFilters,
  ): Promise<GalleryResponse> {
    const normalizedKeyword = keyword.trim();
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const pageSize = Math.max(
      filters.pageSize && filters.pageSize > 0 ? filters.pageSize : env.pageSizeDefault,
      env.productsPerKeyword,
    );

    const products = dedupeProducts(
      (await this.shopeeClient.searchProducts(normalizedKeyword, pageSize, page))
        .map(normalizeProduct)
        .filter((product) => isProductValid(product) && product.isValid),
    );

    const filtered = applyGalleryFilters(
      this.buildResponse(
        [{ keyword: normalizedKeyword, rank: 1, source: "live" }],
        products,
        "live",
      ),
      {
        ...filters,
        keyword: undefined,
        page: 1,
        pageSize,
      },
    );

    return {
      ...filtered,
      pagination: {
        page,
        pageSize,
        totalItems: filtered.products.length,
        totalPages: page + (filtered.products.length === pageSize ? 1 : 0),
      },
      meta: {
        ...filtered.meta,
        cacheHit: false,
        source: "live",
      },
    };
  }

  private buildResponse(
    keywords: TrendingKeyword[],
    products: ProductCard[],
    source: "live" | "fallback",
  ): GalleryResponse {
    return {
      keywords,
      products,
      pagination: {
        page: 1,
        pageSize: env.pageSizeDefault,
        totalItems: products.length,
        totalPages: Math.max(1, Math.ceil(products.length / env.pageSizeDefault)),
      },
      meta: {
        generatedAt: new Date().toISOString(),
        totalKeywords: keywords.length,
        totalProducts: products.length,
        cacheHit: false,
        source,
      },
    };
  }
}
