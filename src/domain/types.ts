export type TrendingKeyword = {
  keyword: string;
  source?: "live" | "cache" | "fallback";
  rank?: number;
};

export type ProductCard = {
  id: string;
  keyword: string;
  title: string;
  imageUrl: string;
  productUrl: string;
  affiliateUrl: string;
  convertedAffiliateUrl?: string;
  convertedAffiliateLongUrl?: string;
  convertedAt?: string;
  canonicalUrl?: string;
  shopName?: string;
  shopId?: string;
  price?: number;
  originalPrice?: number;
  discountPercent?: number;
  ratingStar?: number;
  sales?: number;
  commissionRate?: number;
  commissionValue?: number;
  currency?: string;
  isValid: boolean;
  fetchedAt: string;
};

export type GallerySort =
  | "relevance"
  | "commission_desc"
  | "rating_desc"
  | "sales_desc"
  | "price_asc"
  | "price_desc";

export type GalleryFilters = {
  minCommission?: number;
  maxCommission?: number;
  minRating?: number;
  keyword?: string;
  sort?: GallerySort;
  page?: number;
  pageSize?: number;
};

export type GalleryResponse = {
  keywords: TrendingKeyword[];
  products: ProductCard[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  meta: {
    generatedAt: string;
    totalKeywords: number;
    totalProducts: number;
    cacheHit: boolean;
    source: "live" | "cache" | "fallback";
  };
};

export type ProviderProduct = Omit<ProductCard, "fetchedAt" | "isValid"> & {
  isValid?: boolean;
  fetchedAt?: string;
};
