import type { GalleryFilters, GalleryResponse, ProductCard } from "../../domain/types";

const compareBySort = (sort: GalleryFilters["sort"]) => {
  switch (sort) {
    case "commission_desc":
      return (a: ProductCard, b: ProductCard) =>
        (b.commissionValue ?? 0) - (a.commissionValue ?? 0);
    case "rating_desc":
      return (a: ProductCard, b: ProductCard) =>
        (b.ratingStar ?? 0) - (a.ratingStar ?? 0);
    case "sales_desc":
      return (a: ProductCard, b: ProductCard) => (b.sales ?? 0) - (a.sales ?? 0);
    case "price_asc":
      return (a: ProductCard, b: ProductCard) => (a.price ?? 0) - (b.price ?? 0);
    case "price_desc":
      return (a: ProductCard, b: ProductCard) => (b.price ?? 0) - (a.price ?? 0);
    default:
      return () => 0;
  }
};

export const applyGalleryFilters = (
  response: GalleryResponse,
  filters: GalleryFilters,
): GalleryResponse => {
  const filteredProducts = response.products
    .filter((product) => {
      if (
        typeof filters.minCommission === "number" &&
        (product.commissionValue ?? product.commissionRate ?? 0) < filters.minCommission
      ) {
        return false;
      }

      if (
        typeof filters.maxCommission === "number" &&
        (product.commissionValue ?? product.commissionRate ?? 0) > filters.maxCommission
      ) {
        return false;
      }

      if (
        typeof filters.minRating === "number" &&
        (product.ratingStar ?? 0) < filters.minRating
      ) {
        return false;
      }

      if (filters.keyword && product.keyword !== filters.keyword) {
        return false;
      }

      return true;
    })
    .sort(compareBySort(filters.sort));

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize = filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 24;
  const totalItems = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = (page - 1) * pageSize;

  return {
    ...response,
    products: filteredProducts.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
    },
    meta: {
      ...response.meta,
      totalProducts: totalItems,
    },
  };
};
