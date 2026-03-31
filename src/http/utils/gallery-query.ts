import type { GalleryFilters, GallerySort } from "../../domain/types";
import { env } from "../../lib/config/env";

const parseNumberQuery = (value: unknown): number | undefined => {
  if (typeof value !== "string" || value.trim().length === 0) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const parseSortQuery = (value: unknown): GallerySort | undefined => {
  const allowed = new Set<GallerySort>([
    "relevance",
    "commission_desc",
    "rating_desc",
    "sales_desc",
    "price_asc",
    "price_desc",
  ]);

  if (typeof value !== "string") {
    return undefined;
  }

  return allowed.has(value as GallerySort) ? (value as GallerySort) : undefined;
};

export const parseGalleryFilters = (query: Record<string, unknown>): GalleryFilters => ({
  minCommission: parseNumberQuery(query.minCommission),
  maxCommission: parseNumberQuery(query.maxCommission),
  minRating: parseNumberQuery(query.minRating),
  keyword: typeof query.keyword === "string" ? query.keyword : undefined,
  sort: parseSortQuery(query.sort),
  page: parseNumberQuery(query.page),
  pageSize: Math.min(
    parseNumberQuery(query.pageSize) ?? env.pageSizeDefault,
    env.pageSizeMax,
  ),
});
